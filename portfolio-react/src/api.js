// O endereco publico da API vem da configuracao do Vite (Aula 29).
// VITE_API_URL nao e segredo: tudo que comeca por VITE_ vai ao navegador.
const API = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export default API;
