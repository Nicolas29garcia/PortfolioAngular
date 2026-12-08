// Conferencia real da Entrega A no proprio Codespace, sem modificar nenhum registro.
// A senha fica apenas na memoria do processo; nao e exibida nem salva em arquivos.
const readline = require('node:readline/promises');
const { Writable } = require('node:stream');
const pool = require('./db');

const URL_BASE = (process.env.API_LOCAL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const saidaOculta = new Writable({
  write(_chunk, _encoding, callback) { callback(); },
});

async function verificar() {
  if (!process.stdin.isTTY) {
    throw new Error('Execute no terminal interativo do Codespaces.');
  }
  const entrada = readline.createInterface({
    input: process.stdin,
    output: saidaOculta,
    terminal: true,
  });
  let email;
  let senha;
  try {
    process.stdout.write('E-mail cadastrado no MariaDB (oculto): ');
    email = (await entrada.question('')).trim();
    process.stdout.write('\nSenha cadastrada (oculta): ');
    senha = await entrada.question('');
    process.stdout.write('\n');
  } finally {
    entrada.close();
  }

  if (!email || !senha) throw new Error('Informe as credenciais de um usuario existente.');

  const [usuarios] = await pool.execute('SELECT id FROM usuarios WHERE email = ?', [email]);
  console.log(usuarios.length === 1
    ? 'OK: e-mail do dono encontrado no banco.'
    : 'FALHOU: e-mail nao consta no banco de dados.');
  if (usuarios.length !== 1) {
    throw new Error('Confirme o e-mail cadastrado. Nao recrie tabelas nem apague usuarios.');
  }

  const pedidoLogin = await fetch(URL_BASE + '/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, senha }),
  });
  senha = undefined;
  if (!pedidoLogin.ok) {
    throw new Error('Login nao autorizado (HTTP ' + pedidoLogin.status + ').');
  }
  const { token } = await pedidoLogin.json();
  if (!token) throw new Error('A API nao devolveu um JWT.');
  console.log('OK: login do dono respondeu HTTP 200 e devolveu JWT (ocultado).');

  const semToken = await fetch(URL_BASE + '/api/projetos/todos');
  if (semToken.status !== 401) {
    throw new Error('/api/projetos/todos sem token deveria devolver 401; recebeu ' + semToken.status);
  }
  console.log('OK: /api/projetos/todos sem token retorna HTTP 401.');

  const invalido = await fetch(URL_BASE + '/api/projetos/todos', {
    headers: { Authorization: 'Bearer token-invalido' },
  });
  if (invalido.status !== 401) {
    throw new Error('Token invalido deveria devolver 401; recebeu ' + invalido.status);
  }
  console.log('OK: token invalido retorna HTTP 401.');

  const privado = await fetch(URL_BASE + '/api/projetos/todos', {
    headers: { Authorization: 'Bearer ' + token },
  });
  if (privado.status !== 200) {
    throw new Error('/api/projetos/todos com token deveria devolver 200; recebeu ' + privado.status);
  }
  const todos = await privado.json();
  if (!Array.isArray(todos) || todos.some(item => !Object.hasOwn(item, 'status'))) {
    throw new Error('A rota privada deve devolver uma lista com o campo status.');
  }

  const [banco] = await pool.query('SELECT id, status FROM projetos');
  if (todos.length !== banco.length) {
    throw new Error('A rota privada omitiu registros do banco (' + todos.length + ' de ' + banco.length + ').');
  }
  const ids = new Set(todos.map(item => item.id));
  if (banco.some(item => !ids.has(item.id))) {
    throw new Error('A rota privada nao incluiu todos os IDs do banco.');
  }
  console.log('OK: rota privada inclui todos os ' + todos.length + ' projetos, inclusive rascunhos.');

  const publico = await fetch(URL_BASE + '/api/projetos');
  if (publico.status !== 200) {
    throw new Error('GET publico de projetos deveria devolver HTTP 200.');
  }
  const projetosPublicos = await publico.json();
  const esperados = banco.filter(item => item.status === 'publicado').length;
  if (!Array.isArray(projetosPublicos) || projetosPublicos.length !== esperados) {
    throw new Error('Rota publica nao retornou a contagem esperada de projetos publicados.');
  }
  console.log('OK: rota publica retorna apenas ' + esperados + ' projetos publicados.');
  console.log('Validacao concluida sem salvar senhas, expor tokens ou alterar dados.');
}

verificar().catch(erro => {
  console.error('VERIFICACAO INCOMPLETA: ' + erro.message);
  process.exitCode = 1;
}).finally(() => pool.end());
