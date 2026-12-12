import { useState } from 'react';
import { api } from '../../api/client.js';
import { useApi } from '../../api/useApi.js';

export default function ShiftsPage() {
    const { data: shifts, error: listError, loading, reload } = useApi('/shifts');
    const [shiftDate, setShiftDate] = useState('');
    const [startTime, setStartTime] = useState('');
    const [endTime, setEndTime] = useState('');
    const [duty, setDuty] = useState('');

    const [submitError, setSubmitError] = useState(null);
    const [success, setSuccess] = useState(null);

    async function handleCreate(event) {
        event.preventDefault();
        setSubmitError(null);
        setSuccess(null);

        try {
            await api.post('/shifts', { shiftDate, startTime, endTime, duty });
            setShiftDate('');
            setStartTime('');
            setEndTime('');
            setDuty('');
            setSuccess('Shift created');
            reload();
        } catch (err) {
            setSubmitError(err.message);
        }
    }

    return (
        <section>
            <h1>Shifts</h1>
            <h2>Create Shift</h2>
            <form onSubmit={handleCreate}>
                <label>
                    Date
                    <input
                        type="date"
                        value={shiftDate}
                        onChange={(event) => setShiftDate(event.target.value)}
                        required
                    />
                </label>
                <label>
                    Start Time
                    <input
                        type="time"
                        value={startTime}
                        onChange={(event) => setStartTime(event.target.value)}
                        required
                    />
                </label>
                <label>
                    End Time
                    <input
                        type="time"
                        value={endTime}
                        onChange={(event) => setEndTime(event.target.value)}
                        required
                    />
                </label>
                <label>
                    Duty
                    <input
                        type="text"
                        value={duty}
                        onChange={(event) => setDuty(event.target.value)}
                        required
                    />
                </label>
                <button type="submit">Create Shift</button>
                {submitError && <p className="error">{submitError}</p>}
                {success && <p className="success">{success}</p>}
            </form>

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
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </section>
    );
}
