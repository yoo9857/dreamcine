// 받은 메일을 버리는 SMTP 서버. 프로덕션 빌드는 인증 메일을 보낼 곳이 없으면 가입을
// 막으므로(services/auth/signup.ts), 가입을 지나는 E2E 에는 받아 줄 곳이 있어야 한다.
// 토큰은 메일이 아니라 DB 에서 읽는다.
import { createServer } from 'node:net'

const port = Number(process.argv[2] ?? 2525)

createServer((socket) => {
  let rest = ''
  let inMessage = false
  const say = (line) => socket.write(`${line}\r\n`)
  socket.setEncoding('utf8')
  socket.on('error', () => socket.destroy())
  socket.on('data', (chunk) => {
    const lines = (rest + chunk).split('\r\n')
    rest = lines.pop() ?? ''
    for (const line of lines) {
      if (inMessage) {
        if (line !== '.') continue
        inMessage = false
        say('250 accepted')
      } else if (/^DATA$/iu.test(line)) {
        inMessage = true
        say('354 go ahead')
      } else if (/^QUIT$/iu.test(line)) {
        socket.end('221 bye\r\n')
      } else {
        say('250 ok')
      }
    }
  })
  say('220 e2e mail sink')
}).listen(port, '127.0.0.1')
