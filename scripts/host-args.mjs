export function parseHost(args) {
  if (args.length === 0) return undefined
  if (args.length === 1 && args[0] === '--host') return true
  if (args.length === 2 && args[0] === '--host' && !args[1].startsWith('-')) return args[1]
  if (args.length === 1 && args[0].startsWith('--host=')) return args[0].slice(7) || true
  throw new Error('Expected [--host [address]]')
}
