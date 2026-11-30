// Cria copias REAIS dos dados publicos da API, sem senhas e sem registros inventados.
// Rode com a API do Codespace ligada: npm run copiar-dados
import { mkdir, writeFile } from 'node:fs/promises';

const endereco = (process.env.API_COPIA_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const destinos = [
  { rota: 'projetos', arquivo: new URL('../public/projetos.json', import.meta.url) },
  { rota: 'tecnologias', arquivo: new URL('../public/tecnologias.json', import.meta.url) },
];

try {
  const copias = await Promise.all(destinos.map(async (destino) => {
    const resposta = await fetch(endereco + '/api/' + destino.rota);
    if (!resposta.ok) {
      throw new Error('/api/' + destino.rota + ' respondeu HTTP ' + resposta.status);
    }
    const dados = await resposta.json();
    if (!Array.isArray(dados)) {
      throw new Error('/api/' + destino.rota + ' não retornou uma lista');
    }
    return { ...destino, dados };
  }));

  for (const copia of copias) {
    await mkdir(new URL('../public/', import.meta.url), { recursive: true });
    await writeFile(copia.arquivo, JSON.stringify(copia.dados, null, 2) + '\n');
    console.log('Cópia atualizada: ' + copia.rota + ' (' + copia.dados.length + ' registros)');
  }
} catch (erro) {
  console.error('Não foi possível criar as cópias. Ligue a API e tente novamente: ' + erro.message);
  process.exitCode = 1;
}
