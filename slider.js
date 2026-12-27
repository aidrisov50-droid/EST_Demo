const photos = ['hero', 'sulfur', 'fertilizers']
const slide = document.querySelector('.hero .photo')
const counter = document.querySelector('.count span')
const progress = document.querySelector('.track span')
let index = 0

document.querySelectorAll('.slider button').forEach((button, direction) => {
  button.addEventListener('click', () => {
    index = (index + (direction ? 1 : -1) + photos.length) % photos.length
    slide.src = 'assets/' + photos[index] + '.png'
    counter.textContent = String(index + 1).padStart(2, '0')
    progress.style.width = (index + 1) / photos.length * 100 + '%'
  })
})
