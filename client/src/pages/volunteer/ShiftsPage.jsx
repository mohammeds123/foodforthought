import { useState } from 'react';
import { api } from '../../api/client.js';
import { useApi } from '../../api/useApi.js';

export default function ShiftsPage() {
    const { data: shifts, error: listError, loading, reload } = useApi('/shifts');
    const [signupError, setSignupError] = useState(null);

    async function handleSignUp(shiftId) {
        setSignupError(null);
        try {
            await api.post(`/shifts/${shiftId}/signup`);
            reload();
        } catch (err) {
            setSignupError(err.message);
        }
    }

    return (
        <section>
            <h1>Shifts</h1>
            {signupError && <p className="error">{signupError}</p>}
            <h2>All Shifts</h2>
            {listError && <p className="error">{listError.message}</p>}
            {loading && !shifts && <p>Loading shifts...</p>}
            {shifts && (
                <table>
                    <thead>
                        <tr>
                            <th>Shift Date</th>
                            <th>Start Time</th>
                            <th>End Time</th>
                            <th>Duty</th>
                            <th>Supervisor</th>
                            <th>Volunteers</th>
                            <th>Sign Up</th>
                        </tr>
                    </thead>
                    <tbody>
                        {shifts.map((shift) => (
                            <tr key={shift.Shift_ID}>
                                <td>{shift.Shift_Date}</td>
                                <td>{shift.Start_Time}</td>
                                <td>{shift.End_Time}</td>
                                <td>{shift.Duty}</td>
                                <td>{shift.Staff_Name}</td>
                                <td>{shift.Volunteer_Names ?? '—'}</td>
                                <td>
                                    {shift.Is_Signed_Up ? (
                                        'Signed Up'
                                    ) : (
                                        <button onClick={() => handleSignUp(shift.Shift_ID)}>Sign Up</button>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </section>
    );
}
