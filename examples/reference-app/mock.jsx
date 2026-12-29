import { mount, initialPage, groups } from './reader.jsx'

let page = initialPage
const studio = window.parent !== window && new URLSearchParams(location.search).has('studio')
  && typeof parent.register === 'function' ? parent : null

mount({
  read: () => page,
  write: value => { page = value },
  reset: () => { page = initialPage }
}, studio, studio?.register(groups))
