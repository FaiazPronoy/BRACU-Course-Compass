import axios from 'axios';
import { logout } from '../redux/features/auth/authSlice';
import { store } from '../redux/store';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  withCredentials: true, // the session is an httpOnly cookie
  headers: { 'X-Requested-With': 'CourseCompass' }, // the server's CSRF check
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && store.getState().auth.signedIn) {
      store.dispatch(logout());
    }
    return Promise.reject(error);
  }
);

export default api;
