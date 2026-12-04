package br.com.senov.provas;

import android.graphics.Bitmap;
import android.graphics.SurfaceTexture;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaCodec;
import android.media.MediaCodecInfo;
import android.media.MediaFormat;
import android.media.MediaMuxer;
import android.media.MediaRecorder;
import android.opengl.EGL14;
import android.opengl.EGLConfig;
import android.opengl.EGLContext;
import android.opengl.EGLDisplay;
import android.opengl.EGLExt;
import android.opengl.EGLSurface;
import android.opengl.GLES11Ext;
import android.opengl.GLES20;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.util.Size;
import android.view.Surface;

import androidx.camera.core.SurfaceRequest;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executor;
import java.util.concurrent.TimeUnit;

/* Dupla com as duas câmeras ao mesmo tempo, desenhada aqui (OpenGL), sem a composição pronta do CameraX:
   a câmera grande ocupa o quadro; a outra fica num quadrinho de cantos redondos que dá para arrastar,
   aumentar/diminuir e trocar. A MESMA imagem vai para a tela, para a foto e para o vídeo (H.264 + som AAC).
   Câmera 0 = trás, 1 = frente (a da frente aparece espelhada, como num espelho). */
final class DuplaGL {
    interface Fim { void pronto(File f); }

    static final int VW = 720, VH = 1280, FW = 1080, FH = 1920;
    private static final int EGL_RECORDABLE_ANDROID = 0x3142;

    private final HandlerThread th = new HandlerThread("dupla-gl");
    private final Handler gh;
    private final Handler principal = new Handler(Looper.getMainLooper());
    private EGLDisplay dpy = EGL14.EGL_NO_DISPLAY;
    private EGLContext ctx = EGL14.EGL_NO_CONTEXT;
    private EGLConfig cfg;
    private EGLSurface vazio = EGL14.EGL_NO_SURFACE, tela = EGL14.EGL_NO_SURFACE, enc = EGL14.EGL_NO_SURFACE;
    private int telaW, telaH;
    private int prog, aPos, uRect, uSize, uM, uCrop, uRot, uMir, uCor, uRaio, uTex;
    private FloatBuffer quad;
    final SurfaceTexture[] st = new SurfaceTexture[2];
    private final int[] tex = new int[2];
    private final float[][] mt = { new float[16], new float[16] };
    private final int[] rot = new int[2], bw = { 1280, 1280 }, bh = { 720, 720 };
    private final boolean[] temQuadro = new boolean[2];
    private boolean pronto;

    /* quadrinho (em frações do quadro 9:16): x, y do canto de cima à esquerda e largura */
    volatile float px = 0.05f, py = 0.07f, pw = 0.34f;
    /* inv = a da frente fica grande */
    volatile boolean inv;

    /* gravação */
    private MediaCodec venc, aenc;
    private MediaMuxer mux;
    private final Object muxTrava = new Object();
    private int vTrilha = -1, aTrilha = -1;
    private boolean muxOn, comSom, gravando;
    private final List<Object[]> espera = new ArrayList<>();
    private Surface encSurface;
    private AudioRecord mic;
    private Thread tAudio;
    private volatile boolean audioRodando;
    private File arqVideo;
    private long t0Nanos;
    /* foto */
    private File pedidoFoto; private Fim fimFoto;

    DuplaGL() {
        th.start();
        gh = new Handler(th.getLooper());
        CountDownLatch ok = new CountDownLatch(1);
        gh.post(() -> { try { iniciarGL(); pronto = true; } catch (Throwable t) { pronto = false; } ok.countDown(); });
        try { ok.await(3, TimeUnit.SECONDS); } catch (InterruptedException e) { }
        if (!pronto) throw new IllegalStateException("OpenGL indisponível");
    }

    float altura() { return pw * (9f / 16f) * (4f / 3f); }

    /* ---------- OpenGL ---------- */
    private static final String VS =
        "attribute vec2 aPos;uniform vec4 uRect;uniform vec2 uSize;varying vec2 vUV;" +
        "void main(){vUV=aPos;vec2 p=uRect.xy+aPos*uRect.zw;gl_Position=vec4(p.x/uSize.x*2.0-1.0,1.0-p.y/uSize.y*2.0,0.0,1.0);}";
    private static final String FS =
        "#extension GL_OES_EGL_image_external : require\n" +
        "precision mediump float;uniform samplerExternalOES uTex;uniform mat4 uM;uniform vec2 uCrop;uniform float uRot;uniform float uMir;" +
        "uniform vec4 uCor;uniform vec4 uRect;uniform float uRaio;varying vec2 vUV;" +
        "float sdf(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+vec2(r);return length(max(q,0.0))+min(max(q.x,q.y),0.0)-r;}" +
        "void main(){float a=1.0;if(uRaio>0.0){vec2 pp=(vUV-0.5)*uRect.zw;a=clamp(0.5-sdf(pp,uRect.zw*0.5,uRaio),0.0,1.0);}" +
        "if(uCor.a>0.0){gl_FragColor=vec4(uCor.rgb,uCor.a*a);return;}" +
        "vec2 u=0.5+(vUV-0.5)*uCrop;if(uMir>0.5)u.x=1.0-u.x;vec2 b;" +
        "if(uRot<0.5)b=u;else if(uRot<1.5)b=vec2(u.y,1.0-u.x);else if(uRot<2.5)b=vec2(1.0-u.x,1.0-u.y);else b=vec2(1.0-u.y,u.x);" +
        "vec2 s=(uM*vec4(b.x,1.0-b.y,0.0,1.0)).xy;gl_FragColor=vec4(texture2D(uTex,s).rgb,a);}";

    private void iniciarGL() {
        dpy = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY);
        int[] v = new int[2]; EGL14.eglInitialize(dpy, v, 0, v, 1);
        int[] at = { EGL14.EGL_RED_SIZE, 8, EGL14.EGL_GREEN_SIZE, 8, EGL14.EGL_BLUE_SIZE, 8, EGL14.EGL_ALPHA_SIZE, 8,
            EGL14.EGL_RENDERABLE_TYPE, EGL14.EGL_OPENGL_ES2_BIT, EGL14.EGL_SURFACE_TYPE, EGL14.EGL_WINDOW_BIT | EGL14.EGL_PBUFFER_BIT,
            EGL_RECORDABLE_ANDROID, 1, EGL14.EGL_NONE };
        EGLConfig[] cs = new EGLConfig[1]; int[] n = new int[1];
        if (!EGL14.eglChooseConfig(dpy, at, 0, cs, 0, 1, n, 0) || n[0] == 0) throw new RuntimeException("egl config");
        cfg = cs[0];
        ctx = EGL14.eglCreateContext(dpy, cfg, EGL14.EGL_NO_CONTEXT, new int[]{ EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, EGL14.EGL_NONE }, 0);
        vazio = EGL14.eglCreatePbufferSurface(dpy, cfg, new int[]{ EGL14.EGL_WIDTH, 1, EGL14.EGL_HEIGHT, 1, EGL14.EGL_NONE }, 0);
        EGL14.eglMakeCurrent(dpy, vazio, vazio, ctx);
        prog = programa(VS, FS);
        aPos = GLES20.glGetAttribLocation(prog, "aPos");
        uRect = GLES20.glGetUniformLocation(prog, "uRect"); uSize = GLES20.glGetUniformLocation(prog, "uSize");
        uM = GLES20.glGetUniformLocation(prog, "uM"); uCrop = GLES20.glGetUniformLocation(prog, "uCrop");
        uRot = GLES20.glGetUniformLocation(prog, "uRot"); uMir = GLES20.glGetUniformLocation(prog, "uMir");
        uCor = GLES20.glGetUniformLocation(prog, "uCor"); uRaio = GLES20.glGetUniformLocation(prog, "uRaio");
        uTex = GLES20.glGetUniformLocation(prog, "uTex");
        float[] q = { 0, 0, 1, 0, 0, 1, 1, 1 };
        quad = ByteBuffer.allocateDirect(q.length * 4).order(ByteOrder.nativeOrder()).asFloatBuffer(); quad.put(q).position(0);
        GLES20.glGenTextures(2, tex, 0);
        for (int i = 0; i < 2; i++) {
            GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, tex[i]);
            GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR);
            GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR);
            GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE);
            GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE);
            st[i] = new SurfaceTexture(tex[i]);
            final int k = i;
            st[i].setOnFrameAvailableListener(s -> novoQuadro(k), gh);
        }
    }
    private static int shader(int tipo, String src) {
        int s = GLES20.glCreateShader(tipo); GLES20.glShaderSource(s, src); GLES20.glCompileShader(s);
        int[] ok = new int[1]; GLES20.glGetShaderiv(s, GLES20.GL_COMPILE_STATUS, ok, 0);
        if (ok[0] == 0) throw new RuntimeException("shader: " + GLES20.glGetShaderInfoLog(s));
        return s;
    }
    private static int programa(String vs, String fs) {
        int p = GLES20.glCreateProgram();
        GLES20.glAttachShader(p, shader(GLES20.GL_VERTEX_SHADER, vs)); GLES20.glAttachShader(p, shader(GLES20.GL_FRAGMENT_SHADER, fs));
        GLES20.glLinkProgram(p);
        int[] ok = new int[1]; GLES20.glGetProgramiv(p, GLES20.GL_LINK_STATUS, ok, 0);
        if (ok[0] == 0) throw new RuntimeException("link: " + GLES20.glGetProgramInfoLog(p));
        return p;
    }

    /* ---------- câmeras ---------- */
    /* entrega ao CameraX a superfície onde a câmera i desenha */
    void fornecer(int i, SurfaceRequest r, Executor ex) {
        Size s = r.getResolution();
        bw[i] = s.getWidth(); bh[i] = s.getHeight();
        st[i].setDefaultBufferSize(bw[i], bh[i]);
        Surface sf = new Surface(st[i]);
        r.setTransformationInfoListener(ex, info -> rot[i] = ((info.getRotationDegrees() % 360) + 360) % 360);
        r.provideSurface(sf, ex, res -> sf.release());
    }
    private void novoQuadro(int i) {
        try { st[i].updateTexImage(); st[i].getTransformMatrix(mt[i]); } catch (Throwable t) { return; }
        temQuadro[i] = true;
        int grande = inv ? 1 : 0;
        /* desenha no ritmo da câmera grande (ou da que estiver mandando imagem) */
        if (i == grande || !temQuadro[grande]) desenharTudo();
    }

    /* ---------- tela (TextureView) ---------- */
    void definirTela(SurfaceTexture s, int w, int h) {
        gh.post(() -> {
            soltarTela();
            try { tela = EGL14.eglCreateWindowSurface(dpy, cfg, new Surface(s), new int[]{ EGL14.EGL_NONE }, 0); telaW = w; telaH = h; }
            catch (Throwable t) { tela = EGL14.EGL_NO_SURFACE; }
        });
    }
    void tamanhoTela(int w, int h) { gh.post(() -> { telaW = w; telaH = h; }); }
    void removerTela() {
        CountDownLatch ok = new CountDownLatch(1);
        gh.post(() -> { soltarTela(); ok.countDown(); });
        try { ok.await(1, TimeUnit.SECONDS); } catch (InterruptedException e) { }
    }
    private void soltarTela() {
        if (tela != EGL14.EGL_NO_SURFACE) { EGL14.eglMakeCurrent(dpy, vazio, vazio, ctx); EGL14.eglDestroySurface(dpy, tela); tela = EGL14.EGL_NO_SURFACE; }
    }

    /* ---------- desenho ---------- */
    private void desenhar(int w, int h) {
        GLES20.glViewport(0, 0, w, h);
        GLES20.glClearColor(0, 0, 0, 1); GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT);
        GLES20.glUseProgram(prog);
        GLES20.glEnable(GLES20.GL_BLEND); GLES20.glBlendFunc(GLES20.GL_SRC_ALPHA, GLES20.GL_ONE_MINUS_SRC_ALPHA);
        GLES20.glEnableVertexAttribArray(aPos); GLES20.glVertexAttribPointer(aPos, 2, GLES20.GL_FLOAT, false, 0, quad);
        GLES20.glUniform2f(uSize, w, h);
        GLES20.glUniform1i(uTex, 0);
        int g = inv ? 1 : 0, p = 1 - g;
        camera(g, 0, 0, w, h, 0);
        float x = px * w, y = py * h, ww = pw * w, hh = ww * 4f / 3f, r = ww * 0.13f, b = Math.max(2f, w * 0.005f);
        /* borda branca fininha e, por cima, a outra câmera com cantos redondos */
        GLES20.glUniform4f(uCor, 1f, 1f, 1f, 0.92f);
        GLES20.glUniform4f(uRect, x - b, y - b, ww + 2 * b, hh + 2 * b); GLES20.glUniform1f(uRaio, r + b);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
        camera(p, x, y, ww, hh, r);
    }
    private void camera(int i, float x, float y, float w, float h, float raio) {
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0); GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, tex[i]);
        GLES20.glUniformMatrix4fv(uM, 1, false, mt[i], 0);
        int rq = rot[i] / 90;
        float wu = (rq % 2 == 1) ? bh[i] : bw[i], hu = (rq % 2 == 1) ? bw[i] : bh[i];
        float au = wu / hu, ar = w / h;
        if (au > ar) GLES20.glUniform2f(uCrop, ar / au, 1f); else GLES20.glUniform2f(uCrop, 1f, au / ar);
        GLES20.glUniform1f(uRot, rq); GLES20.glUniform1f(uMir, i == 1 ? 1f : 0f);
        GLES20.glUniform4f(uCor, 0, 0, 0, 0);
        GLES20.glUniform4f(uRect, x, y, w, h); GLES20.glUniform1f(uRaio, raio);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }
    private void desenharTudo() {
        try {
            if (tela != EGL14.EGL_NO_SURFACE && telaW > 0) {
                EGL14.eglMakeCurrent(dpy, tela, tela, ctx);
                desenhar(telaW, telaH);
                EGL14.eglSwapBuffers(dpy, tela);
            }
            if (gravando && enc != EGL14.EGL_NO_SURFACE) {
                EGL14.eglMakeCurrent(dpy, enc, enc, ctx);
                desenhar(VW, VH);
                EGLExt.eglPresentationTimeANDROID(dpy, enc, System.nanoTime());
                EGL14.eglSwapBuffers(dpy, enc);
                drenarVideo(false);
            }
            if (pedidoFoto != null) tirarFoto();
        } catch (Throwable t) { }
    }

    /* ---------- foto (1080 × 1920, com o quadrinho) ---------- */
    void foto(File f, Fim fim) { gh.post(() -> { pedidoFoto = f; fimFoto = fim; }); }
    private void tirarFoto() {
        File f = pedidoFoto; Fim fim = fimFoto; pedidoFoto = null; fimFoto = null;
        File res = null;
        EGLSurface pb = EGL14.EGL_NO_SURFACE;
        try {
            pb = EGL14.eglCreatePbufferSurface(dpy, cfg, new int[]{ EGL14.EGL_WIDTH, FW, EGL14.EGL_HEIGHT, FH, EGL14.EGL_NONE }, 0);
            EGL14.eglMakeCurrent(dpy, pb, pb, ctx);
            desenhar(FW, FH);
            ByteBuffer buf = ByteBuffer.allocateDirect(FW * FH * 4).order(ByteOrder.nativeOrder());
            GLES20.glReadPixels(0, 0, FW, FH, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, buf);
            /* o OpenGL lê de baixo para cima: inverte as linhas */
            byte[] a = new byte[FW * FH * 4]; buf.get(a);
            byte[] b = new byte[a.length]; int lin = FW * 4;
            for (int y = 0; y < FH; y++) System.arraycopy(a, y * lin, b, (FH - 1 - y) * lin, lin);
            Bitmap bmp = Bitmap.createBitmap(FW, FH, Bitmap.Config.ARGB_8888);
            bmp.copyPixelsFromBuffer(ByteBuffer.wrap(b));
            try (FileOutputStream o = new FileOutputStream(f)) { bmp.compress(Bitmap.CompressFormat.JPEG, 92, o); }
            bmp.recycle();
            res = f;
        } catch (Throwable t) { res = null; }
        finally { EGL14.eglMakeCurrent(dpy, vazio, vazio, ctx); if (pb != EGL14.EGL_NO_SURFACE) EGL14.eglDestroySurface(dpy, pb); }
        final File r = res; principal.post(() -> fim.pronto(r));
    }

    /* ---------- vídeo ---------- */
    boolean comecar(File f, boolean som) {
        CountDownLatch ok = new CountDownLatch(1); final boolean[] deu = { false };
        gh.post(() -> {
            try {
                MediaFormat vf = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, VW, VH);
                vf.setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface);
                vf.setInteger(MediaFormat.KEY_BIT_RATE, 6_000_000); vf.setInteger(MediaFormat.KEY_FRAME_RATE, 30); vf.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1);
                venc = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC);
                venc.configure(vf, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE);
                encSurface = venc.createInputSurface();
                venc.start();
                enc = EGL14.eglCreateWindowSurface(dpy, cfg, encSurface, new int[]{ EGL14.EGL_NONE }, 0);
                mux = new MediaMuxer(f.getAbsolutePath(), MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
                arqVideo = f; vTrilha = -1; aTrilha = -1; muxOn = false; espera.clear(); comSom = som;
                t0Nanos = System.nanoTime();
                if (som) comecarAudio();
                gravando = true; deu[0] = true;
            } catch (Throwable t) { soltarGravacao(); deu[0] = false; }
            ok.countDown();
        });
        try { ok.await(3, TimeUnit.SECONDS); } catch (InterruptedException e) { }
        return deu[0];
    }
    private void comecarAudio() {
        int sr = 44100;
        int min = AudioRecord.getMinBufferSize(sr, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        try {
            mic = new AudioRecord(MediaRecorder.AudioSource.CAMCORDER, sr, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(min, 8192) * 2);
            MediaFormat af = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, sr, 1);
            af.setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC);
            af.setInteger(MediaFormat.KEY_BIT_RATE, 128_000); af.setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 16384);
            aenc = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC);
            aenc.configure(af, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE);
            aenc.start();
            mic.startRecording();
        } catch (Throwable t) {
            /* sem microfone: o vídeo sai sem som */
            try { if (mic != null) mic.release(); } catch (Throwable e) { } mic = null;
            try { if (aenc != null) aenc.release(); } catch (Throwable e) { } aenc = null;
            comSom = false; return;
        }
        audioRodando = true;
        tAudio = new Thread(() -> {
            byte[] pcm = new byte[4096]; long amostras = 0; long base = System.nanoTime() / 1000;
            MediaCodec.BufferInfo bi = new MediaCodec.BufferInfo();
            boolean enviouFim = false; long limite = 0;
            try {
                while (true) {
                    if (!enviouFim) {
                        int in = aenc.dequeueInputBuffer(10_000);
                        if (in >= 0) {
                            ByteBuffer ib = aenc.getInputBuffer(in); ib.clear();
                            long pts = base + amostras * 1_000_000L / sr;
                            if (!audioRodando) { aenc.queueInputBuffer(in, 0, 0, pts, MediaCodec.BUFFER_FLAG_END_OF_STREAM); enviouFim = true; limite = System.currentTimeMillis() + 2000; }
                            else {
                                int k = mic.read(pcm, 0, Math.min(pcm.length, ib.remaining()));
                                if (k < 0) k = 0;
                                ib.put(pcm, 0, k);
                                aenc.queueInputBuffer(in, 0, k, pts, 0);
                                amostras += k / 2;
                            }
                        }
                    }
                    boolean eos = false;
                    while (true) {
                        int o = aenc.dequeueOutputBuffer(bi, enviouFim ? 10_000 : 0);
                        if (o == MediaCodec.INFO_TRY_AGAIN_LATER) break;
                        if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) { synchronized (muxTrava) { aTrilha = mux.addTrack(aenc.getOutputFormat()); iniciarMux(); } continue; }
                        if (o < 0) continue;
                        ByteBuffer ob = aenc.getOutputBuffer(o);
                        if ((bi.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0 && bi.size > 0) escrever(false, ob, bi);
                        aenc.releaseOutputBuffer(o, false);
                        if ((bi.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) { eos = true; break; }
                    }
                    if (eos || (enviouFim && System.currentTimeMillis() > limite)) break;
                }
            } catch (Throwable t) { }
        }, "dupla-audio");
        tAudio.start();
    }
    private void iniciarMux() {
        if (muxOn || vTrilha < 0 || (comSom && aTrilha < 0)) return;
        mux.start(); muxOn = true;
        for (Object[] e : espera) mux.writeSampleData((Integer) e[0], (ByteBuffer) e[1], (MediaCodec.BufferInfo) e[2]);
        espera.clear();
    }
    private void escrever(boolean video, ByteBuffer ob, MediaCodec.BufferInfo bi) {
        synchronized (muxTrava) {
            int tr = video ? vTrilha : aTrilha; if (tr < 0) return;
            ob.position(bi.offset); ob.limit(bi.offset + bi.size);
            if (muxOn) { mux.writeSampleData(tr, ob, bi); return; }
            /* ainda esperando a outra trilha: guarda uma cópia */
            ByteBuffer c = ByteBuffer.allocate(bi.size); c.put(ob); c.flip();
            MediaCodec.BufferInfo b2 = new MediaCodec.BufferInfo(); b2.set(0, bi.size, bi.presentationTimeUs, bi.flags);
            espera.add(new Object[]{ tr, c, b2 });
        }
    }
    private void drenarVideo(boolean ate) {
        if (venc == null) return;
        MediaCodec.BufferInfo bi = new MediaCodec.BufferInfo();
        long limite = System.currentTimeMillis() + 3000;
        while (true) {
            int o = venc.dequeueOutputBuffer(bi, ate ? 10_000 : 0);
            if (o == MediaCodec.INFO_TRY_AGAIN_LATER) { if (!ate || System.currentTimeMillis() > limite) break; continue; }
            if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) { synchronized (muxTrava) { vTrilha = mux.addTrack(venc.getOutputFormat()); iniciarMux(); } continue; }
            if (o < 0) continue;
            ByteBuffer ob = venc.getOutputBuffer(o);
            if ((bi.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0 && bi.size > 0) escrever(true, ob, bi);
            venc.releaseOutputBuffer(o, false);
            if ((bi.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) break;
        }
    }
    boolean gravando() { return gravando; }
    void parar(Fim fim) {
        gh.post(() -> {
            File f = arqVideo; boolean ok = false;
            try {
                gravando = false;
                if (venc != null) { venc.signalEndOfInputStream(); drenarVideo(true); }
                audioRodando = false;
                if (tAudio != null) { try { tAudio.join(3000); } catch (InterruptedException e) { } }
                synchronized (muxTrava) { ok = muxOn; }
            } catch (Throwable t) { ok = false; }
            soltarGravacao();
            final File r = ok ? f : null; principal.post(() -> fim.pronto(r));
        });
    }
    private void soltarGravacao() {
        gravando = false; audioRodando = false;
        try { if (mic != null) { mic.stop(); mic.release(); } } catch (Throwable e) { } mic = null;
        try { if (aenc != null) { aenc.stop(); aenc.release(); } } catch (Throwable e) { } aenc = null;
        try { if (venc != null) { venc.stop(); venc.release(); } } catch (Throwable e) { } venc = null;
        if (enc != EGL14.EGL_NO_SURFACE) { EGL14.eglMakeCurrent(dpy, vazio, vazio, ctx); EGL14.eglDestroySurface(dpy, enc); enc = EGL14.EGL_NO_SURFACE; }
        try { if (encSurface != null) encSurface.release(); } catch (Throwable e) { } encSurface = null;
        synchronized (muxTrava) { try { if (mux != null) { if (muxOn) mux.stop(); mux.release(); } } catch (Throwable e) { } mux = null; muxOn = false; espera.clear(); }
        tAudio = null;
    }

    void liberar() {
        gh.post(() -> {
            soltarGravacao(); soltarTela();
            for (int i = 0; i < 2; i++) { try { if (st[i] != null) st[i].release(); } catch (Throwable e) { } }
            try {
                EGL14.eglMakeCurrent(dpy, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT);
                if (vazio != EGL14.EGL_NO_SURFACE) EGL14.eglDestroySurface(dpy, vazio);
                EGL14.eglDestroyContext(dpy, ctx); EGL14.eglTerminate(dpy);
            } catch (Throwable e) { }
            th.quitSafely();
        });
    }
}
