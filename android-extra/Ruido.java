package br.com.senov.provas;

import android.media.MediaCodec;
import android.media.MediaCodecInfo;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMuxer;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/* Tira o ruído de fundo (ventilador, chiado, vento leve) do som de um vídeo gravado.
   Decodifica o áudio, aplica "spectral gating" (estima o ruído nos trechos mais silenciosos
   e reduz só essas frequências), codifica de novo em AAC e junta com o vídeo original, sem
   recodificar a imagem. Se algo falhar, devolve false e o vídeo original continua valendo. */
final class Ruido {
    private Ruido() { }

    private static final int N = 1024, HOP = N / 2;
    private static final double ALFA = 1.7, PISO = 0.12;

    static boolean limpar(File entrada, File saida) {
        MediaExtractor ex = null;
        try {
            ex = new MediaExtractor();
            ex.setDataSource(entrada.getAbsolutePath());
            int at = -1, vt = -1; MediaFormat af = null, vf = null;
            for (int i = 0; i < ex.getTrackCount(); i++) {
                MediaFormat f = ex.getTrackFormat(i); String m = f.getString(MediaFormat.KEY_MIME);
                if (m == null) continue;
                if (m.startsWith("audio/") && at < 0) { at = i; af = f; }
                else if (m.startsWith("video/") && vt < 0) { vt = i; vf = f; }
            }
            if (at < 0 || vt < 0) return false;

            /* 1) áudio → PCM 16 bits */
            int[] fmt = new int[]{ af.getInteger(MediaFormat.KEY_SAMPLE_RATE), af.getInteger(MediaFormat.KEY_CHANNEL_COUNT) };
            long[] t0 = new long[]{ -1 };
            short[] pcm = decodificar(ex, at, af, fmt, t0);
            ex.release(); ex = null;
            int sr = fmt[0], ch = Math.max(1, fmt[1]);
            if (pcm == null || pcm.length < ch * N * 8) return false;

            /* 2) limpeza, canal por canal */
            int n = pcm.length / ch;
            for (int c = 0; c < ch; c++) {
                double[] x = new double[n];
                for (int i = 0; i < n; i++) x[i] = pcm[i * ch + c] / 32768.0;
                double[] y = limparCanal(x, sr);
                if (y == null) return false;
                for (int i = 0; i < n; i++) { double v = Math.max(-1, Math.min(1, y[i])); pcm[i * ch + c] = (short) Math.round(v * 32767); }
            }

            /* 3) PCM → AAC */
            List<byte[]> blocos = new ArrayList<>(); List<MediaCodec.BufferInfo> infos = new ArrayList<>();
            MediaFormat aacFmt = codificar(pcm, sr, ch, Math.max(0, t0[0]), blocos, infos);
            if (aacFmt == null || blocos.isEmpty()) return false;

            /* 4) junta o vídeo original com o som limpo */
            juntar(entrada, vt, vf, aacFmt, blocos, infos, saida);
            return saida.length() > 0;
        } catch (Throwable t) {
            try { saida.delete(); } catch (Throwable e) { }
            return false;
        } finally {
            if (ex != null) try { ex.release(); } catch (Throwable e) { }
        }
    }

    private static short[] decodificar(MediaExtractor ex, int at, MediaFormat af, int[] fmt, long[] t0) throws Exception {
        ex.selectTrack(at);
        MediaCodec dec = MediaCodec.createDecoderByType(af.getString(MediaFormat.KEY_MIME));
        dec.configure(af, null, null, 0); dec.start();
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
        boolean fimEntrada = false, fim = false; int voltas = 0;
        try {
            while (!fim && voltas++ < 200000) {
                if (!fimEntrada) {
                    int ii = dec.dequeueInputBuffer(10000);
                    if (ii >= 0) {
                        ByteBuffer b = dec.getInputBuffer(ii);
                        int tam = b == null ? -1 : ex.readSampleData(b, 0);
                        if (tam < 0) { dec.queueInputBuffer(ii, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM); fimEntrada = true; }
                        else { dec.queueInputBuffer(ii, 0, tam, ex.getSampleTime(), 0); ex.advance(); }
                    }
                }
                int oi = dec.dequeueOutputBuffer(info, 10000);
                if (oi == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                    MediaFormat of = dec.getOutputFormat();
                    if (of.containsKey(MediaFormat.KEY_SAMPLE_RATE)) fmt[0] = of.getInteger(MediaFormat.KEY_SAMPLE_RATE);
                    if (of.containsKey(MediaFormat.KEY_CHANNEL_COUNT)) fmt[1] = of.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
                    if (of.containsKey("pcm-encoding") && of.getInteger("pcm-encoding") != 2) return null; /* só 16 bits */
                } else if (oi >= 0) {
                    if (info.size > 0) {
                        if (t0[0] < 0) t0[0] = info.presentationTimeUs;
                        ByteBuffer o = dec.getOutputBuffer(oi);
                        byte[] tmp = new byte[info.size];
                        o.position(info.offset); o.limit(info.offset + info.size); o.get(tmp);
                        bos.write(tmp);
                    }
                    dec.releaseOutputBuffer(oi, false);
                    if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) fim = true;
                }
            }
        } finally { try { dec.stop(); } catch (Throwable e) { } dec.release(); }
        byte[] b = bos.toByteArray();
        short[] s = new short[b.length / 2];
        ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer().get(s);
        return s;
    }

    /* spectral gating com janela sqrt-Hann (reconstrução perfeita com 50% de sobreposição) */
    private static double[] limparCanal(double[] x, int sr) {
        int quadros = (x.length - N) / HOP + 1;
        if (quadros < 8) return null;
        double[] jan = new double[N];
        for (int i = 0; i < N; i++) jan[i] = Math.sqrt(0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
        int B = N / 2 + 1;
        double[][] mag = new double[quadros][];
        double[] energia = new double[quadros];
        double[] re = new double[N], im = new double[N];
        for (int q = 0; q < quadros; q++) {
            int p = q * HOP;
            for (int i = 0; i < N; i++) { re[i] = x[p + i] * jan[i]; im[i] = 0; }
            fft(re, im, false);
            double[] m = new double[B]; double e = 0;
            for (int k = 0; k < B; k++) { m[k] = Math.hypot(re[k], im[k]); e += m[k] * m[k]; }
            mag[q] = m; energia[q] = e;
        }
        /* perfil do ruído: média dos 20% de quadros mais silenciosos */
        Integer[] ordem = new Integer[quadros];
        for (int i = 0; i < quadros; i++) ordem[i] = i;
        final double[] en = energia;
        Arrays.sort(ordem, (a, b) -> Double.compare(en[a], en[b]));
        int qs = Math.max(5, quadros / 5);
        double[] ruido = new double[B];
        for (int j = 0; j < qs; j++) { double[] m = mag[ordem[j]]; for (int k = 0; k < B; k++) ruido[k] += m[k]; }
        for (int k = 0; k < B; k++) ruido[k] /= qs;
        /* sem ruído perceptível: não mexe */
        double totalRuido = 0; for (double v : ruido) totalRuido += v;
        if (totalRuido < 1e-4) return x;

        double[] y = new double[x.length];
        double[] gAnt = new double[B]; Arrays.fill(gAnt, 1);
        double hzPorBin = (double) sr / N;
        for (int q = 0; q < quadros; q++) {
            int p = q * HOP;
            for (int i = 0; i < N; i++) { re[i] = x[p + i] * jan[i]; im[i] = 0; }
            fft(re, im, false);
            double[] m = mag[q], g = new double[B];
            for (int k = 0; k < B; k++) {
                double gk = m[k] > 1e-12 ? 1 - ALFA * ruido[k] / m[k] : 0;
                gk = Math.max(PISO, Math.min(1, gk));
                if (k * hzPorBin < 70) gk = Math.min(gk, 0.1); /* corta o ronco grave */
                g[k] = gk;
            }
            /* suaviza no tempo (sobe rápido, desce devagar) e entre frequências vizinhas: menos "chiado musical" */
            for (int k = 0; k < B; k++) {
                double viz = (g[Math.max(0, k - 1)] + g[k] + g[Math.min(B - 1, k + 1)]) / 3;
                double gs = viz > gAnt[k] ? 0.7 * viz + 0.3 * gAnt[k] : 0.4 * viz + 0.6 * gAnt[k];
                gAnt[k] = gs;
            }
            for (int k = 0; k < B; k++) {
                re[k] *= gAnt[k]; im[k] *= gAnt[k];
                if (k > 0 && k < N / 2) { re[N - k] = re[k]; im[N - k] = -im[k]; }
            }
            fft(re, im, true);
            for (int i = 0; i < N; i++) y[p + i] += re[i] * jan[i];
        }
        /* o fim que não coube num quadro inteiro fica como estava */
        int fimProc = (quadros - 1) * HOP + N;
        for (int i = fimProc; i < x.length; i++) y[i] = x[i] * 0.5;
        return y;
    }

    /* FFT radix-2 in-place (N potência de 2); inversa já divide por N */
    private static void fft(double[] re, double[] im, boolean inv) {
        int n = re.length;
        for (int i = 1, j = 0; i < n; i++) {
            int bit = n >> 1;
            for (; (j & bit) != 0; bit >>= 1) j ^= bit;
            j ^= bit;
            if (i < j) { double t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
        }
        for (int len = 2; len <= n; len <<= 1) {
            double ang = 2 * Math.PI / len * (inv ? 1 : -1), wr = Math.cos(ang), wi = Math.sin(ang);
            for (int i = 0; i < n; i += len) {
                double cr = 1, ci = 0;
                for (int k = 0; k < len / 2; k++) {
                    int a = i + k, b = a + len / 2;
                    double xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
                    re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
                    double t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
                }
            }
        }
        if (inv) for (int i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
    }

    private static MediaFormat codificar(short[] pcm, int sr, int ch, long t0, List<byte[]> blocos, List<MediaCodec.BufferInfo> infos) throws Exception {
        MediaFormat f = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, sr, ch);
        f.setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC);
        f.setInteger(MediaFormat.KEY_BIT_RATE, ch > 1 ? 160000 : 96000);
        f.setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 32768);
        MediaCodec enc = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC);
        enc.configure(f, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE); enc.start();
        MediaFormat saidaFmt = null;
        MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
        int pos = 0; boolean fimEntrada = false, fim = false; int voltas = 0;
        try {
            while (!fim && voltas++ < 400000) {
                if (!fimEntrada) {
                    int ii = enc.dequeueInputBuffer(10000);
                    if (ii >= 0) {
                        ByteBuffer b = enc.getInputBuffer(ii); b.clear();
                        int cabe = Math.min(b.remaining() / 2, pcm.length - pos);
                        cabe -= cabe % ch;
                        long pts = t0 + (long) (pos / ch) * 1000000L / sr;
                        if (cabe <= 0) { enc.queueInputBuffer(ii, 0, 0, pts, MediaCodec.BUFFER_FLAG_END_OF_STREAM); fimEntrada = true; }
                        else {
                            b.order(ByteOrder.LITTLE_ENDIAN).asShortBuffer().put(pcm, pos, cabe);
                            enc.queueInputBuffer(ii, 0, cabe * 2, pts, 0); pos += cabe;
                        }
                    }
                }
                int oi = enc.dequeueOutputBuffer(info, 10000);
                if (oi == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) saidaFmt = enc.getOutputFormat();
                else if (oi >= 0) {
                    boolean config = (info.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) != 0;
                    if (info.size > 0 && !config) {
                        ByteBuffer o = enc.getOutputBuffer(oi);
                        byte[] tmp = new byte[info.size];
                        o.position(info.offset); o.limit(info.offset + info.size); o.get(tmp);
                        MediaCodec.BufferInfo bi = new MediaCodec.BufferInfo();
                        bi.set(0, info.size, info.presentationTimeUs, info.flags & ~MediaCodec.BUFFER_FLAG_END_OF_STREAM);
                        blocos.add(tmp); infos.add(bi);
                    }
                    enc.releaseOutputBuffer(oi, false);
                    if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) fim = true;
                }
            }
        } finally { try { enc.stop(); } catch (Throwable e) { } enc.release(); }
        return saidaFmt;
    }

    private static void juntar(File entrada, int vt, MediaFormat vf, MediaFormat aacFmt, List<byte[]> blocos, List<MediaCodec.BufferInfo> infos, File saida) throws Exception {
        MediaMuxer mux = new MediaMuxer(saida.getAbsolutePath(), MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
        MediaExtractor ex = new MediaExtractor();
        try {
            ex.setDataSource(entrada.getAbsolutePath());
            ex.selectTrack(vt);
            if (vf.containsKey("rotation-degrees")) mux.setOrientationHint(vf.getInteger("rotation-degrees"));
            int vi = mux.addTrack(vf), ai = mux.addTrack(aacFmt);
            mux.start();
            int cap = vf.containsKey(MediaFormat.KEY_MAX_INPUT_SIZE) ? Math.max(vf.getInteger(MediaFormat.KEY_MAX_INPUT_SIZE), 1 << 20) : 4 << 20;
            ByteBuffer buf = ByteBuffer.allocate(cap);
            MediaCodec.BufferInfo bi = new MediaCodec.BufferInfo();
            while (true) {
                buf.clear();
                int tam = ex.readSampleData(buf, 0);
                if (tam < 0) break;
                int fl = (ex.getSampleFlags() & MediaExtractor.SAMPLE_FLAG_SYNC) != 0 ? MediaCodec.BUFFER_FLAG_KEY_FRAME : 0;
                bi.set(0, tam, ex.getSampleTime(), fl);
                mux.writeSampleData(vi, buf, bi);
                ex.advance();
            }
            for (int i = 0; i < blocos.size(); i++) mux.writeSampleData(ai, ByteBuffer.wrap(blocos.get(i)), infos.get(i));
            mux.stop();
        } finally {
            try { mux.release(); } catch (Throwable e) { }
            ex.release();
        }
    }
}
