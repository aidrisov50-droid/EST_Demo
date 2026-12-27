// Keep spaces and explicit line breaks so headings wrap as in the original layout.
function prepareHeading(heading) {
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT)
  const nodes = []
  while (walker.nextNode()) nodes.push(walker.currentNode)

  let order = 0
  for (const node of nodes) {
    const parts = node.data.split(/(\s+)/).map(token => {
      if (!token.trim()) return token
      const mask = document.createElement('span')
      mask.className = 'word-mask'
      const word = document.createElement('span')
      word.className = 'word'
      word.textContent = token
      word.style.setProperty('--delay', order++ * 65 + 'ms')
      mask.append(word)
      return mask
    })
    node.replaceWith(...parts)
  }
}

if ('IntersectionObserver' in window && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      entry.target.classList.replace('pending', 'entering')
      observer.unobserve(entry.target)
    }
  })

  // Keyboard navigation should expose the focused link immediately.
  document.addEventListener('focusin', event => {
    const block = event.target.closest('.pending, .entering')
    if (!block) return
    observer.unobserve(block)
    block.classList.remove('pending', 'entering')
  })

  document.querySelectorAll('h1, h2').forEach(prepareHeading)
  document.querySelectorAll([
    '.hero > .photo', '.intro > *', '.controls', '.heading .label', 'h2',
    '.description', '.facts li', '.cards a', '#suppliers .cta', 'footer > *'
  ].join(',')).forEach(element => {
    element.classList.add('pending')
    observer.observe(element)
  })
}
