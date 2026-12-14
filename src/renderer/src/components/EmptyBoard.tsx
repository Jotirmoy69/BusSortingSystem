import { useEffect, useState } from 'react'
import { Avatar } from '@astryxdesign/core/Avatar'
import { Grid } from '@astryxdesign/core/Grid'
import { HStack } from '@astryxdesign/core/HStack'
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/VStack'
import jotirmoy from '../../../../assets/images/team/jotirmoy.png'
import raiyan from '../../../../assets/images/team/raiyan.png'

const TEAM = [
  { name: 'Jotirmoy', photo: jotirmoy },
  { name: 'Raiyan', photo: raiyan },
]

/** The Hylith mark. */
const LOGO = 'M155.247 13.5C155.247 20.9558 149.203 27 141.747 27H114.749C107.293 27 101.249 33.0439 101.249 40.4995C101.249 47.9551 95.2051 53.999 87.7495 53.999H13.5C6.04416 53.999 0 47.9549 0 40.499C0 33.0432 6.04416 26.999 13.5 26.999H47.2485C54.7041 26.999 60.748 20.9551 60.748 13.4995C60.748 6.04394 66.792 0 74.2476 0H141.747C149.203 0 155.247 6.04416 155.247 13.5Z'

type BoardQuote = { quote: string; author?: string }

/** Longer quotes are skipped: they cannot be read from across the yard. */
const LONGEST = 180

const pickQuote = (lines: string[]): BoardQuote | null => {
  for (let attempt = 0; attempt < 50 && lines.length; attempt++) {
    try {
      const entry: BoardQuote = JSON.parse(lines[Math.floor(Math.random() * lines.length)])
      if (entry.quote && entry.quote.length <= LONGEST) return entry
    } catch {
      // a damaged line: try another
    }
  }
  return null
}

/** What the display board shows while it has no buses. */
export default function EmptyBoard() {
  const [quote, setQuote] = useState<BoardQuote | null>(null)

  useEffect(() => {
    // loaded on demand, so only an empty board pays for the file
    import('../../../../assets/data/display/quotes.jsonl?raw')
      .then(({ default: raw }) => setQuote(pickQuote(raw.split('\n').filter((line) => line.trim()))))
      .catch((error) => console.error('Could not load the quotes:', error))
  }, [])

  // the opening words are set bold
  const words = quote?.quote.split(' ') ?? []

  return (
    <Grid columns={{ minWidth: 320 }} gap={10} className="pb-board fixed inset-0 overflow-auto p-8 md:p-16">
      <VStack gap={10} justify="between">
        <VStack gap={3} hAlign="start">
          <svg viewBox="0 0 156 54" className="w-32 lg:w-44" fill="currentColor" aria-hidden="true">
            <path d={LOGO} />
          </svg>
          <Text className="text-xl lg:text-3xl">A Hylith Product</Text>
        </VStack>
        <VStack gap={4}>
          <Text className="text-3xl lg:text-5xl">Built By</Text>
          {TEAM.map(({ name, photo }) => (
            <HStack key={name} gap={4} vAlign="center">
              <Avatar src={photo} name={name} size={64} />
              <Text className="text-3xl lg:text-5xl">{name}</Text>
            </HStack>
          ))}
        </VStack>
      </VStack>

      <VStack gap={8} justify="center">
        {quote && (
          <>
            <Text className="text-2xl lg:text-4xl leading-snug text-pretty">
              <Text className="text-2xl lg:text-4xl" weight="bold">{words.slice(0, 2).join(' ')}</Text>
              {' ' + words.slice(2).join(' ')}
            </Text>
            {quote.author && (
              <Text className="self-end text-xl lg:text-3xl" weight="bold">{'\u2013 ' + quote.author}</Text>
            )}
          </>
        )}
      </VStack>
    </Grid>
  )
}
