// Guia rápido para evitar fechamento imediato da câmera no Android (BarcodeScannerModal):
// 1. Não chame onClose() dentro de catch/cleanup de getUserMedia antes de verificar se o modal ainda está aberto.
// 2. Guarde o stream em ref (streamRef) e pare as tracks APENAS no unmount/botão Fechar explícito.
// 3. No ZXing/BarcodeDetector, use um flag `cancelled` e `isClosingRef` para ignorar callbacks tardios.
// 4. Exiba mensagem clara de permissão/HTTPS em vez de fechar o modal automaticamente.
