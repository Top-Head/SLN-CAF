export type TourStep = {
  /** Valor de `data-tour`, ou um seletor de id (`#identidade`). Sem alvo, aparece ao centro. */
  target?: string;
  title: string;
  text: string;
  /** Só aparece com este separador da página aberto. */
  tab?: string;
};
