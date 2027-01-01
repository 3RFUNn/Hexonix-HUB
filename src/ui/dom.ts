export const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
};

export const button = (
  className: string,
  onPress: () => void,
  ...children: (Node | string)[]
): HTMLButtonElement => {
  const node = el('button', `btn ${className}`, ...children);
  node.type = 'button';
  node.addEventListener('click', onPress);
  return node;
};

/** For markup written in the source only: never pass anything that changes at run time. */
export const markup = (className: string, source: string): HTMLSpanElement => {
  const node = el('span', className);
  node.innerHTML = source;
  return node;
};

export const setText = (node: Node, text: string): void => {
  if (node.textContent !== text) node.textContent = text;
};
