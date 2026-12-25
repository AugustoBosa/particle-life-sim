// a pessoa (menu de acessibilidade) ou o sistema pede menos movimento? (acesso.ts)
export const menosMovimento = () => typeof document !== 'undefined' && document.documentElement.hasAttribute('data-movimento');
