import axios from 'axios';

// Set VITE_API_URL in client/.env (e.g. http://localhost:5500/api) for local
// development. Without it, the deployed backend is used.
const baseURL =
  import.meta.env.VITE_API_URL || 'https://eldercarebackend.onrender.com/api';

const apiRequest = axios.create({
  baseURL,
  withCredentials: true,
});

export default apiRequest;
