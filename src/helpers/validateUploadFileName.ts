const obterFallbackComData = (): string => {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  const hora = String(agora.getHours()).padStart(2, '0');
  const minuto = String(agora.getMinutes()).padStart(2, '0');
  const segundo = String(agora.getSeconds()).padStart(2, '0');

  return `sem-nome-${ano}-${mes}-${dia}-${hora}-${minuto}-${segundo}`;
};

function validateUploadFileName(texto: string): string {
  if (!texto || typeof texto !== 'string') {
    return obterFallbackComData();
  }
  // 1. Dicionário com assinatura de índice para o TypeScript
  const dataReplaceMath: { [key: string]: string } = {
    á: 'a', à: 'a', ã: 'a', é: 'e', è: 'e', í: 'i', ì: 'i', ó: 'o', ò: 'o', õ: 'o', ú: 'u', ù: 'u', ç: 'c',
    Á: 'a', À: 'a', Ã: 'a', É: 'e', È: 'e', Í: 'i', Ì: 'i', Ó: 'o', Ò: 'o', Õ: 'o', Ú: 'u', Ù: 'u', Ç: 'c',
    '@': '', '#': '', '&': ''
  };

  const dataMath = /á|à|ã|é|è|í|ì|ó|ò|õ|ú|ù|ç|Á|À|Ã|É|È|Í|Ì|Ó|Ò|Õ|Ú|Ù|Ç|@|#|&/g;

  // 2. Substitui os acentos pelos equivalentes limpos
  let textoTratado = texto.replace(dataMath, (match) => dataReplaceMath[match] ?? '');

  // 3. Converte para minúsculas para padronizar
  textoTratado = textoTratado.toLowerCase();

  // 4. Substitui espaços e underlines por hífens
  textoTratado = textoTratado.replace(/[\s_]+/g, '-');

  // 5. Remove qualquer caractere que não seja letra, número, ponto ou hífen
  textoTratado = textoTratado.replace(/[^\w\d.\-]/g, '');

  // 6. Remove hífens duplicados (ex: "video---novo" vira "video-novo")
  textoTratado = textoTratado.replace(/-+/g, '-');

  // 7. Remove hífens sobressalentes no início ou no fim do texto
  textoTratado = textoTratado.replace(/^-+|-+$/g, '');

  // Retorna o texto tratado ou o fallback caso tenha restado uma string vazia
  return Array(textoTratado).join('') as string || 'sem-nome';
}

export default validateUploadFileName;
