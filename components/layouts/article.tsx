import type { ReactNode } from 'react'
import { motion, type Variants } from 'framer-motion'
import Head from 'next/head'
import { GridItemStyle } from '../grid-item'

const variants: Variants = {
  hidden: { opacity: 0, x: 0, y: 20 },
  enter: { opacity: 1, x: 0, y: 0 },
  exit: { opacity: 0, x: -0, y: 20 }
}

type LayoutProps = {
  children: ReactNode
  title?: string
}

const Layout = ({ children, title }: LayoutProps) => {
  const t = `GalaxyVN - ${title}`
  return (
    <motion.article
      initial="hidden"
      animate="enter"
      exit="exit"
      variants={variants}
      transition={{ duration: 0.4, ease: 'easeInOut' }}
      style={{ position: 'relative' }}
    >
      <>
        {title && (
          <Head>
            <title>{t}</title>
            <meta name="twitter:title" content={t} />
            <meta property="og:title" content={t} />
          </Head>
        )}
        {children}

        <GridItemStyle />
      </>
    </motion.article>
  )
}

export default Layout
