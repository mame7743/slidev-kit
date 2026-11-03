declare module '*.vue' {
  import type { Component } from 'vue'
  const component: Component
  export default component
}

declare module 'virtual:slidev-kit-designs' {
  import type { Design } from '../interface/design'
  const designs: Record<string, Design>
  export default designs
}
