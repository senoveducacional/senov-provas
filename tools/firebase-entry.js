/* Reúne só as partes do Firebase que o FlashPapo usa.
   O tools/build.py empacota este arquivo em www/vendor/firebase.js (variável global FB). */
export { initializeApp } from "firebase/app";
export {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, onAuthStateChanged,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, sendEmailVerification,
  sendPasswordResetEmail, updatePassword, reauthenticateWithCredential, EmailAuthProvider,
  deleteUser, reload, updateProfile, connectAuthEmulator
} from "firebase/auth";
export {
  initializeFirestore, persistentLocalCache, persistentSingleTabManager, persistentMultipleTabManager, memoryLocalCache,
  doc, collection, getDoc, getDocFromServer, getDocs, setDoc, updateDoc, deleteDoc, addDoc, onSnapshot,
  query, where, orderBy, limit, limitToLast, startAt, endAt, writeBatch, runTransaction,
  serverTimestamp, arrayUnion, arrayRemove, increment, deleteField, getCountFromServer, Timestamp, Bytes, connectFirestoreEmulator
} from "firebase/firestore";
