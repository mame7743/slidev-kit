import assert from 'node:assert/strict'

// Check rendered hierarchy, not CSS source strings. Cover/section/end own their composition.
export async function assertMessageHierarchy(slide) {
  const result = await slide.evaluate(el => {
    const box = node => {
      const r = node.getBoundingClientRect()
      const css = getComputedStyle(node)
      return { x: r.x, y: r.y, width: r.width, height: r.height, size: parseFloat(css.fontSize), weight: parseInt(css.fontWeight, 10) }
    }
    const title = el.querySelector('.kit-intro > h1')
    const frame = el.getBoundingClientRect()
    return {
      layout: el.dataset.layout,
      titles: el.querySelectorAll('h1').length,
      title: title && { ...box(title), x: title.getBoundingClientRect().x - frame.x, y: title.getBoundingClientRect().y - frame.y },
      headings: [...el.querySelectorAll('.kit-body h2, .kit-body h3')].map(box),
      support: [...el.querySelectorAll('.kit-intro > :not(h1), .kit-body > :not(.kit-intro)')].map(box),
      titleLeft: title?.getBoundingClientRect().x,
    }
  })
  if (['cover', 'section', 'end'].includes(result.layout)) return null
  assert.equal(result.titles, 1, `${result.layout}: one primary message`)
  assert(result.title, `${result.layout}: message must precede support in the intro`)
  for (const heading of result.headings) {
    assert(heading.size < result.title.size, `${result.layout}: support heading competes with message size`)
    assert(heading.weight < result.title.weight, `${result.layout}: support heading competes with message weight`)
  }
  for (const support of result.support) {
    if (!support.width || !support.height) continue
    assert(support.x > result.titleLeft + 4, `${result.layout}: support must be inset from message axis`)
  }
  return result.title
}
