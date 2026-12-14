import 'dotenv/config'
import { prisma } from '../src/lib/prisma'
import { anoAtualManaus } from '../src/lib/fiorilli/parse'
import { sincronizarSip } from '../src/lib/sip/sync'

function argumento(nome: string): string | undefined {
  const indice = process.argv.indexOf(nome)
  return indice >= 0 ? process.argv[indice + 1] : undefined
}

async function main() {
  const ano = Number(argumento('--ano') || anoAtualManaus())
  const mesTexto = argumento('--mes')
  const limiteTexto = argumento('--limite')
  const resultado = await sincronizarSip({
    ano,
    mes: mesTexto ? Number(mesTexto) : undefined,
    limite: limiteTexto ? Number(limiteTexto) : undefined,
    origem: 'CLI',
  })
  console.log(JSON.stringify(resultado, null, 2))
}

main()
  .catch((erro) => {
    console.error(erro)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
