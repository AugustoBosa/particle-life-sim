// o sistema pede menos movimento? (preferência do usuário)
export const menosMovimento = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
