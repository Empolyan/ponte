import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/** Única pasta que `file_paths.xml` deixa entregar a outras apps. */
const FOLDER = 'exports';

/** Guarda o ficheiro na cache e abre o menu de partilha: o WebView do Android não faz transferências. */
export async function shareOnAndroid(name: string, text: string, title: string) {
  const directory = Directory.Cache;
  try {
    // As cópias anteriores já foram entregues.
    await Filesystem.rmdir({ path: FOLDER, directory, recursive: true });
  } catch {
    // Ainda não há nenhuma.
  }
  const { uri } = await Filesystem.writeFile({
    path: `${FOLDER}/${name}`,
    data: text,
    directory,
    encoding: Encoding.UTF8,
    recursive: true,
  });
  await Share.share({ files: [uri], dialogTitle: title });
}
