import { useState } from 'react';
import { useAppContext } from '../context/AppContext';
import { parsePriceInput, priceRowFromInputs, savePriceEdit } from '../data/priceStore';
import { formatNumber } from '../lib/format';
import { itemName } from './ItemDisplay';
import { Modal } from './Modal';

/**
 * 就地調價彈窗：修改單一物品的市場買價、市場賣價、自訂價。
 * 儲存沿用市價頁的寫入（savePriceEdit → localStorage `price_data`，再交給 Context 的 setPriceRows），
 * 所以全站用 priceRows 的計算會立即重算。讀寫的都是本機價格，社群價只列出供參考。
 */
export function PriceEditorModal({ itemId }: { itemId: number }) {
  const { data, t, ownPriceRows, setPriceRows, communityPrices, closePriceEditor } = useAppContext();
  const existing = ownPriceRows.find((row) => Number(row[0]) === itemId);
  const shared = communityPrices.get(itemId);
  const [marketBuy, setMarketBuy] = useState(String(existing?.[1] ?? 0));
  const [marketSell, setMarketSell] = useState(String(existing?.[2] ?? 0));
  const [customPrice, setCustomPrice] = useState(String(existing?.[3] ?? 0));

  const parsed = {
    marketBuy: parsePriceInput(marketBuy),
    marketSell: parsePriceInput(marketSell),
    customPrice: parsePriceInput(customPrice),
  };
  const valid = parsed.marketBuy !== null && parsed.marketSell !== null && parsed.customPrice !== null;

  const save = () => {
    const { marketBuy: buy, marketSell: sell, customPrice: custom } = parsed;
    if (buy === null || sell === null || custom === null) return;
    setPriceRows(savePriceEdit(ownPriceRows, priceRowFromInputs(itemId, { marketBuy: buy, marketSell: sell, customPrice: custom })));
    closePriceEditor();
  };

  const fields: Array<[string, string, (value: string) => void, number | null]> = [
    [t('market buy'), marketBuy, setMarketBuy, parsed.marketBuy],
    [t('market sell'), marketSell, setMarketSell, parsed.marketSell],
    [t('custom price'), customPrice, setCustomPrice, parsed.customPrice],
  ];

  return (
    <Modal
      title={`${t('Edit price')}: ${data ? itemName(itemId, data, t) : `Item ${itemId}`} (#${itemId})`}
      onClose={closePriceEditor}
      actions={
        <>
          <button className="button primary" type="button" disabled={!valid} onClick={save}>
            {t('Save')}
          </button>
          <button className="button" type="button" onClick={closePriceEditor}>
            {t('Cancel')}
          </button>
        </>
      }
    >
      <div
        className="stack price-editor"
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            save();
          }
        }}
      >
        {shared ? (
          <div className="muted">
            {t('Community')}: {t('market buy')} {shared.buy ? formatNumber(shared.buy) : '—'}／{t('market sell')}{' '}
            {shared.sell ? formatNumber(shared.sell) : '—'}
          </div>
        ) : null}
        {fields.map(([label, value, setValue, parsedValue]) => (
          <label key={label} className="price-editor-field">
            <span>{label}</span>
            <input
              className={`input ${parsedValue === null ? 'is-invalid' : ''}`}
              type="text"
              inputMode="decimal"
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
          </label>
        ))}
      </div>
    </Modal>
  );
}
