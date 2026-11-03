import ClassicHeader from './classic/Header.vue'
import ClassicFooter from './classic/Footer.vue'
import MinimalHeader from './minimal/Header.vue'
import MinimalFooter from './minimal/Footer.vue'
import TechHeader from './tech/Header.vue'
import TechFooter from './tech/Footer.vue'
import BoldHeader from './bold/Header.vue'
import BoldFooter from './bold/Footer.vue'

const themes = {
  classic: { Header: ClassicHeader, Footer: ClassicFooter },
  minimal: { Header: MinimalHeader, Footer: MinimalFooter },
  tech: { Header: TechHeader, Footer: TechFooter },
  bold: { Header: BoldHeader, Footer: BoldFooter },
}

export function getKitChrome(variant) {
  return themes[variant] ?? themes.classic
}
