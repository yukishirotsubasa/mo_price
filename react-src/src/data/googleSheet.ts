/** 以 Google Visualization 查詢公開可檢視的試算表（市價頁與社群價共用） */

let loading: Promise<any> | null = null;

function loadVisualization(): Promise<any> {
  loading ??= new Promise<any>((resolve, reject) => {
    const start = () => {
      const google = (window as any).google;
      google.charts.load('current', { packages: ['corechart', 'table'] });
      google.charts.setOnLoadCallback(() => resolve(google));
    };
    if ((window as any).google?.charts) {
      start();
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://www.gstatic.com/charts/loader.js';
    script.onload = start;
    script.onerror = () => {
      // 移除失敗的 script 並清掉記憶，下一次呼叫才會重試
      script.remove();
      loading = null;
      reject(new Error('Google Charts loader 載入失敗'));
    };
    document.head.appendChild(script);
  });
  return loading;
}

/**
 * @param params gviz 網址參數，例如 `sheet=Sheet1`
 * @param columns 取前幾欄
 * @param query 查詢語法；不傳就是整張表
 */
export async function queryGoogleSheet(
  spreadsheetId: string,
  params: string,
  columns: number,
  query?: string,
): Promise<unknown[][]> {
  const google = await loadVisualization();
  return new Promise((resolve, reject) => {
    const request = new google.visualization.Query(`https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?${params}`);
    if (query) request.setQuery(query);
    request.send((response: any) => {
      if (response.isError()) {
        reject(new Error(response.getMessage()));
        return;
      }
      const table = response.getDataTable();
      const rows: unknown[][] = [];
      for (let rowIndex = 0; rowIndex < table.getNumberOfRows(); rowIndex += 1) {
        rows.push(Array.from({ length: columns }, (_, col) => table.getValue(rowIndex, col)));
      }
      resolve(rows);
    });
  });
}
