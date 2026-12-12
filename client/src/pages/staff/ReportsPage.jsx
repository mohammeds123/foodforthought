import { useApi } from '../../api/useApi.js';

export default function ReportsPage() {
    const { data: donations, error: donationsError } = useApi('/reports/donations');
    const { data: inventory, error: inventoryError } = useApi('/reports/inventory');
    const { data: deliveries, error: deliveriesError } = useApi('/reports/deliveries');

    return (
        <section>
            <h1>Reports</h1>

            <h2>Donations</h2>
            {donationsError && <p className="error">{donationsError.message}</p>}
            {donations && (
                <table>
                    <thead>
                        <tr>
                            <th>Month</th>
                            <th>Type</th>
                            <th>Donations</th>
                            <th>Total funds</th>
                        </tr>
                    </thead>
                    <tbody>
                        {donations.map((row) => (
                            <tr key={`${row.Month}-${row.Donation_Type}`}>
                                <td>{row.Month ?? '—'}</td>
                                <td>{row.Donation_Type}</td>
                                <td>{row.Donation_Count}</td>
                                <td>{row.Total_Funds}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}

            <h2>Inventory</h2>
            {inventoryError && <p className="error">{inventoryError.message}</p>}
            {inventory && (
                <table>
                    <thead>
                        <tr>
                            <th>Item</th>
                            <th>Category</th>
                            <th>Low-stock threshold</th>
                            <th>Available</th>
                            <th>Lots</th>
                        </tr>
                    </thead>
                    <tbody>
                        {inventory.map((row) => (
                            <tr key={row.Item_Name}>
                                <td>{row.Item_Name}</td>
                                <td>{row.Food_Category ?? '—'}</td>
                                <td>{row.Low_Stock_Threshold ?? '—'}</td>
                                <td>{row.Quantity_Available}</td>
                                <td>{row.Lot_Count}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}

            <h2>Deliveries</h2>
            {deliveriesError && <p className="error">{deliveriesError.message}</p>}
            {deliveries && (
                <table>
                    <thead>
                        <tr>
                            <th>Type</th>
                            <th>Status</th>
                            <th>Attempts</th>
                        </tr>
                    </thead>
                    <tbody>
                        {deliveries.map((row) => (
                            <tr key={`${row.Fulfillment_Type}-${row.Status}`}>
                                <td>{row.Fulfillment_Type}</td>
                                <td>{row.Status}</td>
                                <td>{row.Attempt_Count}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </section>
    );
}
