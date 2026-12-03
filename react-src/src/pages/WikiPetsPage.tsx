import { DataTable } from '../components/DataTable';
import { useAppContext } from '../context/AppContext';
import { asArray, formatNumber } from '../lib/format';
import { Page, itemCell } from './common';

export function WikiPetsPage() {
  const { data, t } = useAppContext();
  if (!data) return null;
  return (
    <Page title={t('Pet')}>
      <DataTable
        headers={[
          t('Id'),
          t('Image'),
          t('Inventory Slots'),
          t('breeding level'),
          t('total eat'),
          t('Eats'),
          t('Pet insurance'),
          t('item id'),
          t('level'),
          t('likes'),
          t('Experience'),
        ]}
        rows={data.pets}
        renderRow={(pet) => [
          pet.b_i,
          pet.params?.item_id ? itemCell(data, t, pet.params.item_id) : t(pet.name),
          pet.params?.inventory_slots ?? '',
          pet.params?.breeding_level ?? '',
          pet.params ? (pet.params.happiness ?? 0) - (pet.params.eat_interval ?? 0) : '',
          <div className="cell-list">
            {Object.entries(pet.params?.eats ?? {}).map(([itemId, value]) => (
              <span key={itemId}>
                {itemCell(data, t, Number(itemId))} ({formatNumber(Number(value) * (pet.params?.eat_interval ?? 1), 2)})
              </span>
            ))}
          </div>,
          asArray<number>(pet.params?.insurance_cost).join(', '),
          pet.params?.item_id ?? '',
          pet.params?.level ?? '',
          <div className="cell-list">
            {asArray<any>(pet.params?.likes).map((like) => {
              const liked = data.pets[like.pet_id];
              return (
                <span key={`${pet.b_i}-${like.pet_id}`}>
                  {liked?.params?.item_id ? itemCell(data, t, liked.params.item_id) : `Pet ${like.pet_id}`} XP {like.xp}
                </span>
              );
            })}
          </div>,
          pet.params?.xp_required ?? '',
        ]}
      />
    </Page>
  );
}
