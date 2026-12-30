import type { Texts } from './en';

export const pt: Texts = {
  play: 'Jogar',
  close: 'Fechar',
  settings: 'Configurações',
  shop: 'Loja',
  map: 'Mapa',
  shopSoon: 'A loja chega em breve!',
  goToCurrent: 'Ir para o nível atual',
  livesFull: 'Cheio',
  player: (state, won, of, lives, coins) =>
    `Estado ${state}, ${won} de ${of} níveis, ${lives} vidas, ${coins} moedas`,

  language: 'Idioma',
  hints: 'Dicas',
  on: 'Ligadas',
  off: 'Desligadas',
  homeScreen: 'Tela inicial',
  signIn: 'Conectar com o Google',
  signOut: 'Sair da conta',
  signInSetup: 'O login do Google ainda não foi configurado!',
  signInUnavailable: 'O login do Google não funciona nesta versão do app!',
  signInFailed: 'Não deu para conectar. Tente de novo!',

  level: (level) => `Nível ${level}`,
  toCollect: (count) => `Junte ${count} doces`,
  collect: 'Colete todos os pedidos!',
  pickBoosters: 'Selecionar boosters:',
  noLives: (minutes, seconds) =>
    `Sem vidas. A próxima chega em ${minutes} minutos e ${seconds} segundos`,

  boosters: {
    color: { name: 'Beijinho', about: 'Comece com um beijinho: ele limpa todos os doces de um tipo!' },
    pair: { name: 'Listrado e embrulhado', about: 'Comece com um doce listrado e um embrulhado!' },
    moves: { name: 'Jogadas extras', about: 'Comece com 5 jogadas a mais!' },
    smash: { name: 'Martelo de pirulito', about: 'Toque no doce que quer quebrar!' },
    switch: { name: 'Troca livre', about: 'Troque dois doces vizinhos sem gastar jogada!' },
    brush: { name: 'Pincel listrado', about: 'Toque num doce para ele virar listrado!' },
    ufo: { name: 'Disco voador', about: 'Toque no tabuleiro para soltar 3 doces embrulhados!' },
    popper: { name: 'Lança-confete', about: 'Toque no tabuleiro para estourar tudo!' },
  },
  unlocksAt: (level) => `Desbloqueie no nível\u00a0${level}!`,
  usedAll: 'Você já usou todos!',
  have: (count) => `Você tem ${count}.`,

  progress: (level, moves, score, left) =>
    `Nível ${level}, ${moves} jogadas, ${score} pontos, faltam ${left} doces`,
  options: 'Opções',
  backToMap: 'Voltar ao mapa',
  restartLevel: 'Recomeçar o nível',
  skip: 'Toque para pular',

  restart: 'Recomeçar',
  leave: 'Sair do nível',
  losesLife: 'Você vai perder 1 vida!',
  losesBoosters: 'E os boosters que você escolheu.',
  losesProgress: 'Seu progresso no nível some.',
  keepPlaying: 'Continuar jogando',

  cheers: ['Doce!', 'Saboroso!', 'Delicioso!', 'Divino!'],
  party: ['Festa', 'Doce!'],
};
