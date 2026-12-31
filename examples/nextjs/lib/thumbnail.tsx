/** Miniatura de uma imagem de public/images, reduzida pelo próprio Next.js. */
export function Thumbnail({ file }: { file: string }) {
  const url = encodeURIComponent(`/images/${file}`);
  return <img src={`/_next/image?url=${url}&w=256&q=75`} alt="" />;
}
