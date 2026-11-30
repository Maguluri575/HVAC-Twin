import axios from "axios"
const api=axios.create({baseURL:import.meta.env.VITE_API_URL||"http://localhost:8000"})
api.interceptors.request.use(c=>{const t=localStorage.getItem("token");if(t)c.headers.Authorization=`Bearer ${t}`;return c})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/portal";
    }
    return Promise.reject(error);
  }
);

export default api
