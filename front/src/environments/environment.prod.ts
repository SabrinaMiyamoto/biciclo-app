import { environment as dev } from './environment';

/**
 * Configuração de produção (usada pelo `npm run build`, ou seja, na Vercel).
 * Igual à de dev, mas apontando para a API hospedada no Render (veja back/README.md, "Publicar a API").
 * Se o Render der outro endereço para o serviço, troque o apiUrl abaixo.
 */
export const environment = {
  ...dev,
  apiUrl: 'https://biciclo-api.onrender.com/api/v1',
  permitirSimulacao: false,
};
