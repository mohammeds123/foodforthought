// The lot table shared by the staff and donor donation detail pages.
export default function InventoryLotTable({ lots }) {
  return (
    <table>
      <thead>
        <tr>
          <th>Lot line</th>
          <th>Item</th>
          <th>Category</th>
          <th>Storage location</th>
          <th>Quantity</th>
          <th>Expiry date</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        {lots.map((row) => (
          <tr key={row.Lot_Line_No}>
            <td>{row.Lot_Line_No}</td>
            <td>{row.Item_Name}</td>
            <td>{row.Food_Category ?? '—'}</td>
            <td>{row.Location_Name}</td>
            <td>{row.Quantity_On_Hand}</td>
            <td>{row.Expiry_Date ?? '—'}</td>
            <td>{row.Lot_Status ?? '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
