/*
 * Greedy Navigation
 *
 * http://codepen.io/lukejacksonn/pen/PwmwWV
 * Rewritten without jQuery: overflowing links fold into a dropdown.
 */

(() => {
  'use strict';

  const nav = document.getElementById('site-nav');
  if (!nav) return;

  const button = nav.querySelector(':scope > button');
  const visible = nav.querySelector('.visible-links');
  const hidden = nav.querySelector('.hidden-links');
  const masthead = document.querySelector('.masthead');
  if (!button || !visible || !hidden) return;

  const tail = visible.querySelector('.persist.tail');
  const breaks = [];

  // Matches jQuery .width(): content box only.
  const contentWidth = (element) => {
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    return rect.width
      - (parseFloat(style.paddingLeft) || 0)
      - (parseFloat(style.paddingRight) || 0)
      - (parseFloat(style.borderLeftWidth) || 0)
      - (parseFloat(style.borderRightWidth) || 0);
  };

  // Matches jQuery .height(): content box only.
  const contentHeight = (element) => {
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    return rect.height
      - (parseFloat(style.paddingTop) || 0)
      - (parseFloat(style.paddingBottom) || 0)
      - (parseFloat(style.borderTopWidth) || 0)
      - (parseFloat(style.borderBottomWidth) || 0);
  };

  const collapsible = () =>
    Array.from(visible.children).filter((item) => !item.classList.contains('persist'));

  const availableSpace = () =>
    button.classList.contains('hidden')
      ? contentWidth(nav)
      : contentWidth(nav) - contentWidth(button) - 30;

  const syncExpanded = () => {
    button.setAttribute('aria-expanded', String(!hidden.classList.contains('hidden')));
  };

  function updateNav() {
    if (contentWidth(visible) > availableSpace()) {
      // The visible list is overflowing: move links into the dropdown.
      while (contentWidth(visible) > availableSpace() && collapsible().length > 0) {
        breaks.push(contentWidth(visible));
        hidden.prepend(collapsible().pop());
        button.classList.remove('hidden');
      }
    } else {
      // There is space for another link again.
      while (breaks.length > 0 && availableSpace() > breaks[breaks.length - 1]) {
        const first = hidden.firstElementChild;
        if (!first) break;
        if (tail && tail.children.length > 0) tail.before(first);
        else visible.append(first);
        breaks.pop();
      }

      if (breaks.length < 1) {
        button.classList.add('hidden');
        button.classList.remove('close');
        hidden.classList.add('hidden');
      }
    }

    syncExpanded();

    // Keep page content below the fixed masthead.
    if (masthead) document.body.style.paddingTop = `${Math.ceil(contentHeight(masthead))}px`;
  }

  window.addEventListener('resize', updateNav);
  if (window.screen && screen.orientation && typeof screen.orientation.addEventListener === 'function') {
    screen.orientation.addEventListener('change', updateNav);
  }

  button.addEventListener('click', () => {
    hidden.classList.toggle('hidden');
    button.classList.toggle('close');
    syncExpanded();
  });

  updateNav();
})();
