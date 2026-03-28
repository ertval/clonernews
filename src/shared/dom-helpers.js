export const createElement = (tagName, options = {}) => {
  const element = document.createElement(tagName);
  const { className, text, attributes = {}, dataset = {}, children = [] } = options;

  if (className) {
    element.className = className;
  }

  if (text !== undefined) {
    element.textContent = String(text);
  }

  for (const [name, value] of Object.entries(attributes)) {
    if (value === false || value === null || value === undefined) {
      continue;
    }

    element.setAttribute(name, String(value));
  }

  for (const [name, value] of Object.entries(dataset)) {
    if (value === false || value === null || value === undefined) {
      continue;
    }

    element.dataset[name] = String(value);
  }

  appendChildren(element, children);

  return element;
};

export const createText = (value) => document.createTextNode(String(value));

export const setText = (element, value) => {
  element.textContent = String(value);

  return element;
};

export const appendChildren = (parent, children) => {
  for (const child of children) {
    if (child === null || child === undefined || child === false) {
      continue;
    }

    parent.append(child.nodeType ? child : document.createTextNode(String(child)));
  }

  return parent;
};

export const clearElement = (element) => {
  element.replaceChildren();

  return element;
};
