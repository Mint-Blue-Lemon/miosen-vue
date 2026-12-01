export interface ServerSentEvent {
  event: string
  data: string
}

export interface ServerSentEventParser {
  feed: (chunk: string) => void
  end: () => void
}

/** 增量解析 SSE 帧，并处理被分割到不同数据块中的 CRLF 序列。 */
export function createServerSentEventParser(
  onEvent: (event: ServerSentEvent) => void,
): ServerSentEventParser {
  let lineBuffer = ''
  let eventName = 'message'
  let dataLines: string[] = []

  function dispatchEvent() {
    if (dataLines.length > 0) {
      onEvent({
        event: eventName || 'message',
        data: dataLines.join('\n'),
      })
    }
    eventName = 'message'
    dataLines = []
  }

  function processLine(line: string) {
    if (line === '') {
      dispatchEvent()
      return
    }
    if (line.startsWith(':')) return

    const separator = line.indexOf(':')
    const field = separator < 0 ? line : line.slice(0, separator)
    let value = separator < 0 ? '' : line.slice(separator + 1)
    if (value.startsWith(' ')) value = value.slice(1)

    if (field === 'event') eventName = value
    if (field === 'data') dataLines.push(value)
  }

  function processBufferedLines(final: boolean) {
    while (lineBuffer.length > 0) {
      const lfIndex = lineBuffer.indexOf('\n')
      const crIndex = lineBuffer.indexOf('\r')
      let boundary = -1
      if (lfIndex >= 0 && crIndex >= 0) boundary = Math.min(lfIndex, crIndex)
      else boundary = Math.max(lfIndex, crIndex)

      if (boundary < 0) break
      if (!final && lineBuffer[boundary] === '\r' && boundary === lineBuffer.length - 1) break

      const line = lineBuffer.slice(0, boundary)
      const boundaryLength = lineBuffer[boundary] === '\r'
        && lineBuffer[boundary + 1] === '\n'
        ? 2
        : 1
      lineBuffer = lineBuffer.slice(boundary + boundaryLength)
      processLine(line)
    }

    if (final && lineBuffer.length > 0) {
      processLine(lineBuffer)
      lineBuffer = ''
    }
  }

  return {
    feed(chunk: string) {
      lineBuffer += chunk
      processBufferedLines(false)
    },
    end() {
      processBufferedLines(true)
      dispatchEvent()
    },
  }
}
