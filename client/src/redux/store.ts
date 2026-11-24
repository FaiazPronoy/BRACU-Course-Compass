import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import { createMigrate, FLUSH, PAUSE, PERSIST, persistReducer, persistStore, PURGE, REGISTER, REHYDRATE } from 'redux-persist';
import storage from 'redux-persist/lib/storage';
import authReducer from './features/auth/authSlice';

// Version 0 kept the sign-in token in localStorage. This removes it from every
// browser that still has it; those people sign in once more to get the cookie.
const migrate = createMigrate({ 1: () => ({ signedIn: false, user: null, _persist: { version: 1, rehydrated: true } }) } as never);

const persistedAuth = persistReducer({ key: 'auth', storage, version: 1, migrate }, authReducer);

export const store = configureStore({
  reducer: { auth: persistedAuth },
  middleware: (getDefault) =>
    getDefault({ serializableCheck: { ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER] } }),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const persistor = persistStore(store);

export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAuth = () => useSelector((s: RootState) => s.auth);
