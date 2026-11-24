import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { User } from '../../../lib/types';

// The session itself is an httpOnly cookie that scripts cannot read. This only
// remembers who is signed in, so the page can draw the right screen at once.
interface AuthState {
  signedIn: boolean;
  user: User | null;
}

const initialState: AuthState = { signedIn: false, user: null };

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setUser: (state, action: PayloadAction<User>) => {
      state.signedIn = true;
      state.user = action.payload;
    },
    updateUser: (state, action: PayloadAction<User>) => {
      state.user = action.payload;
    },
    logout: (state) => {
      state.signedIn = false;
      state.user = null;
    },
  },
});

export const { setUser, updateUser, logout } = authSlice.actions;

export default authSlice.reducer;
