/**
 * Configuração de PRODUÇÃO (usada pelo `npm run build`, ou seja, na Vercel).
 * Cópia do environment.ts com a API do Render. Não importe o environment.ts aqui:
 * no build ele é trocado por este arquivo e o import vira circular (página em branco).
 */
export const environment = {
  apiUrl: 'https://biciclo-api.onrender.com/api/v1',
  firebase: {
    apiKey: 'AIzaSyCjGlpQJzlw9ktD6D2FiXg3QV6FFIFbjVk',
    authDomain: 'biciclo-18016.firebaseapp.com',
    projectId: 'biciclo-18016',
    appId: '1:699018870093:web:0244f058af10ddb060cb04',
  },
  /**
   * Google Maps JavaScript API. Chave criada no Google Cloud Console (veja o README).
   * Restrinja a chave por "Referenciadores HTTP" (ex.: http://localhost:4200/*) e só à Maps JavaScript API.
   * mapId: 'DEMO_MAP_ID' funciona para testes; para produção crie um Map ID no console.
   */
  googleMaps: {
    apiKey: 'AIzaSyCwC0DkDrcZZI7rmlLlLHELyjNCl1fuGSs',
    mapId: 'DEMO_MAP_ID',
  },
  /** Mostra o botão "Simular trajeto" para testar sem sair pedalando. Use false na versão final. */
  permitirSimulacao: false,
  /**
   * Botão "Baixar o app".
   * - Vazio (''): o próprio site é instalado como app (PWA), de graça e sem loja.
   * - Preenchido: o botão abre este link (ex.: um .apk no Google Drive/GitHub Releases ou a página na Play Store).
   */
  app: {
    downloadUrl: '',
  },
  /** Centro padrão do mapa (Florianópolis). */
  centro: { latitude: -27.5954, longitude: -48.548 },
};
