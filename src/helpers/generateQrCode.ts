// qrGenerator.js
const QRCode = require('qrcode');
const { createCanvas, loadImage } = require('canvas');

const generateQRCode = async (url: string, text = "Hostvsl") => {
  try {
    // Gera o QR Code como um buffer
    const qrCodeBuffer = await QRCode.toBuffer(url);
    const qrCodeSize = 300; // Tamanho do QR Code em pixels

    // Cria um canvas para desenhar
    const canvas = createCanvas(qrCodeSize, qrCodeSize);
    const context = canvas.getContext('2d');

    // Carrega o QR Code como uma imagem
    const qrImage = await loadImage(qrCodeBuffer);
    context.drawImage(qrImage, 0, 0, qrCodeSize, qrCodeSize);

    // Configura o texto
    context.font = 'bold 30px Arial';
    const textWidth = context.measureText(text).width;

    // Adiciona a borda branca ao texto
    context.strokeStyle = 'white'; // Cor da borda
    context.lineWidth = 5; // Espessura da borda
    context.strokeText(text, (qrCodeSize - textWidth) / 2, qrCodeSize / 2); // Desenha o contorno

    // Preenche o texto com a cor preta
    context.fillStyle = '#0070F3'; // Cor do texto
    context.fillText(text, (qrCodeSize - textWidth) / 2, qrCodeSize / 2); // Desenha o texto preenchido

    // Retorna a imagem final como Data URL
    return canvas.toDataURL();
  } catch (err) {
    console.error('Erro ao gerar QR Code:', err);
    throw err;
  }
};

module.exports = {
  generateQRCode,
};
