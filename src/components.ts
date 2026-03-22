/**
 * create button element
 * @param id ID selector
 * @param text text on the button
 * @param onClick click event handler
 */
export const createButton = (id: string, text: string, onClick: () => void): HTMLButtonElement => {
  const buttonElement: HTMLButtonElement = document.createElement('button')
  buttonElement.textContent = text
  buttonElement.onclick = () => {
    onClick()
  }
  buttonElement.setAttribute('id', id)
  return buttonElement
}

/**
 * creates tick box
 * @param id ID selector
 * @param label label displayed on the checkbox
 */
export const createInputCheck = (id: string, label: string): HTMLLabelElement => {
  const inputElement: HTMLInputElement = document.createElement('input')
  const inputLabelElement: HTMLLabelElement = document.createElement('label')
  inputLabelElement.textContent = label
  inputElement.setAttribute('type', 'checkbox')
  inputElement.setAttribute('id', id)
  inputLabelElement.appendChild(inputElement)
  return inputLabelElement
}

/**
 * creates text element
 * @param id ID selector
 * @param text text
 */
export const createText = (id: string, text: string): HTMLSpanElement => {
  const spanElement: HTMLSpanElement = document.createElement('span')
  spanElement.textContent = text
  spanElement.setAttribute('id', id)
  return spanElement
}