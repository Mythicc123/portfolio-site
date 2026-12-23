// Run a request along a drawing's wires once, when it comes into view.
if ('IntersectionObserver' in window && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      entry.target.classList.add('trace')
      observer.unobserve(entry.target)
    }
  }, { threshold: 0.35 })
  document.querySelectorAll('.drawing').forEach(el => observer.observe(el))
}
