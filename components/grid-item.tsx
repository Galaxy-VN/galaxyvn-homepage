import NextLink from 'next/link'
import Image, { type StaticImageData } from 'next/image'
import type { ReactNode } from 'react'
import { Box, Text, LinkBox, LinkOverlay } from '@chakra-ui/react'
import { Global } from '@emotion/react'

type GridItemBaseProps = {
  children?: ReactNode
  title: string
  thumbnail: StaticImageData
}

type GridItemProps = GridItemBaseProps & {
  href: string
}

export const GridItem = ({ children = null, href, title, thumbnail }: GridItemProps) => (
  <Box w="100%" textAlign="center">
    <LinkBox cursor="pointer">
      <Image
        src={thumbnail}
        alt={title}
        className="grid-item-thumbnail"
        placeholder="blur"
        loading="lazy"
      />
      <LinkOverlay href={href} target="_blank" rel="noopener noreferrer">
        <Text mt={2}>{title}</Text>
      </LinkOverlay>
      <Text fontSize={14}>{children}</Text>
    </LinkBox>
  </Box>
)

type GridItemWithIdProps = GridItemBaseProps & {
  id: string
}

export const WorkGridItem = ({ children, id, title, thumbnail }: GridItemWithIdProps) => (
  <Box w="100%" textAlign="center" role="group">
      <LinkBox cursor="pointer">
        <Image
          src={thumbnail}
          alt={title}
          className="grid-item-thumbnail"
          placeholder="blur"
        />
        <LinkOverlay as={NextLink} href={`/works/${id}`} scroll={false}>
          <Text mt={2} fontSize={20}>
            {title}
          </Text>
        </LinkOverlay>
        <Text fontSize={14}>{children}</Text>
      </LinkBox>
  </Box>
)

export const UseGridItem = ({ children, id, title, thumbnail }: GridItemWithIdProps) => (
    <Box w="100%" textAlign="center" role="group">
        <LinkBox cursor="pointer">
            <Image
                src={thumbnail}
                alt={title}
                className="grid-item-thumbnail"
                placeholder="blur"
            />
            <LinkOverlay as={NextLink} href={`/uses/${id}`} scroll={false}>
                <Text mt={2} fontSize={20}>
                    {title}
                </Text>
            </LinkOverlay>
            <Text fontSize={14}>{children}</Text>
        </LinkBox>
    </Box>
)

export const GridItemStyle = () => (
  <Global
    styles={`
      .grid-item-thumbnail {
        border-radius: 12px;
      }
    `}
  />
)
