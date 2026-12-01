import { describe, expect, it } from 'vitest'
import { createServerSentEventParser } from '@/utils/sse'

describe('createServerSentEventParser', () => {
  it('parses multiline data when CRLF boundaries are split across chunks', () => {
    const events: Array<{ event: string; data: string }> = []
    const parser = createServerSentEventParser(event => events.push(event))

    parser.feed('event: chunk\r\ndata: first\r')
    parser.feed('\ndata: second\r\n\r')
    parser.feed('\n')

    expect(events).toEqual([{ event: 'chunk', data: 'first\nsecond' }])
  })

  it('dispatches a final event without a trailing blank line', () => {
    const events: Array<{ event: string; data: string }> = []
    const parser = createServerSentEventParser(event => events.push(event))

    parser.feed(': keep-alive\nevent: done\ndata: {"message":"ok"}')
    parser.end()

    expect(events).toEqual([{ event: 'done', data: '{"message":"ok"}' }])
  })

  it('removes only the optional first space after the data field', () => {
    const events: Array<{ event: string; data: string }> = []
    const parser = createServerSentEventParser(event => events.push(event))

    parser.feed('data:  indented\n\n')

    expect(events).toEqual([{ event: 'message', data: ' indented' }])
  })
})
