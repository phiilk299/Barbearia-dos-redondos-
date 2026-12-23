// ============================================================================
// FICHEIRO: config.js — A LIGAÇÃO À BASE DE DADOS
// O endereço do projeto Supabase da barbearia e a chave pública (publishable).
// Esta chave é feita para andar dentro de apps públicas: sozinha não dá acesso
// a nada, porque a tabela só aceita quem entrou com email e password.
// Deixar `chave` vazia faz a app funcionar só com os dados do telemóvel.
// ============================================================================
window.CONFIG_SUPABASE = {
  url: 'https://aajjhfzwmsgcfdflielx.supabase.co',
  chave: 'sb_publishable_9Q29ghpSTj-EGocVh3D24A_0bjVhfQw',
};

// Notificações (lembretes das despesas): a chave pública VAPID. Serve para o telemóvel
// aceitar notificações vindas do nosso envio diário; sozinha não envia nada.
window.CONFIG_PUSH = {
  chavePublica: 'BHSJXlh6DLHu-BnEfpPhEziQQmGRXV5ElSydaG4XZPQqacEw8-XJ9JDrZklF08EpaYOoHWWQ6xd_yNW2DDzyIX4',
};
