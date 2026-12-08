// Redefine a senha de um usuario EXISTENTE sem apagar projetos ou recriar tabelas.
// A senha nao e passada como argumento, nao aparece no terminal e nunca e registrada.
const bcrypt = require('bcryptjs');
const readline = require('node:readline/promises');
const { Writable } = require('node:stream');
const pool = require('./db');

async function redefinir() {
  const email = process.argv[2];
  if (!email || process.argv.length !== 3 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120 ||
      !process.stdin.isTTY) {
    console.error('Uso no terminal do Codespaces: node redefinir-senha.js seu-email');
    process.exitCode = 1;
    return;
  }

  const [usuarios] = await pool.execute('SELECT id FROM usuarios WHERE email = ?', [email]);
  if (usuarios.length !== 1) {
    console.error('E-mail nao encontrado ou duplicado. Nenhuma alteracao foi feita.');
    process.exitCode = 1;
    return;
  }

  const saidaSilenciosa = new Writable({
    write(_texto, _encoding, callback) { callback(); },
  });
  const entrada = readline.createInterface({
    input: process.stdin, output: saidaSilenciosa, terminal: true,
  });
  let senha;
  let confirmacao;
  try {
    process.stdout.write('Escolha uma SENHA NOVA (oculta): ');
    senha = await entrada.question('');
    process.stdout.write('\nRepita a senha nova (oculta): ');
    confirmacao = await entrada.question('');
    process.stdout.write('\n');
  } finally {
    entrada.close();
  }

  if (senha.length < 8 || Buffer.byteLength(senha, 'utf8') > 72 || senha !== confirmacao) {
    console.error('As senhas devem coincidir, ter pelo menos 8 caracteres e no maximo 72 bytes.');
    process.exitCode = 1;
    return;
  }

  const hash = await bcrypt.hash(senha, 10);
  senha = undefined;
  confirmacao = undefined;
  const [resultado] = await pool.execute(
    'UPDATE usuarios SET senha_hash = ? WHERE id = ? AND email = ?',
    [hash, usuarios[0].id, email],
  );
  if (resultado.affectedRows !== 1) throw new Error('Usuario nao foi atualizado.');
  console.log('Senha redefinida com sucesso para o usuario existente. Nenhum projeto foi alterado.');
}

redefinir().catch(erro => {
  console.error('Nao foi possivel redefinir a senha: ' + erro.message);
  process.exitCode = 1;
}).finally(() => pool.end());
