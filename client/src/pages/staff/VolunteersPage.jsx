import { useState } from 'react';
import { api } from '../../api/client.js';
import { useApi } from '../../api/useApi.js';

export default function VolunteersPage() {
    const { data: volunteers, error: listError, loading, reload } = useApi('/volunteers');
    const [volunteerName, setVolunteerName] = useState('');
    const [startDate, setStartDate] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');

    const [submitError, setSubmitError] = useState(null);
    const [success, setSuccess] = useState(null);

    const [skillText, setSkillText] = useState({});
    const [skillError, setSkillError] = useState(null);

    async function handleRegister(event) {
        event.preventDefault();
        setSubmitError(null);
        setSuccess(null);

        try {
            await api.post('/volunteers', { volunteerName, startDate, email, phone });
            setVolunteerName('');
            setStartDate('');
            setEmail('');
            setPhone('');
            setSuccess('Volunteer registered successfully');
            reload();
        } catch (err) {
            setSubmitError(err.message);
        }
    }

    async function handleAddSkill(volunteerId) {
        setSkillError(null);
        try {
            await api.post(`/volunteers/${volunteerId}/skills`, { skill: skillText[volunteerId] });
            setSkillText((prev) => ({ ...prev, [volunteerId]: '' }));
            reload();
        } catch (err) {
            setSkillError(err.message);
        }
    }

    return (
        <section>
            <h1>Volunteers</h1>

            <h2>Register volunteer</h2>
            <form onSubmit={handleRegister}>
                <label>
                    Name
                    <input value={volunteerName} onChange={(event) => setVolunteerName(event.target.value)} required />
                </label>
                <label>
                    Start Date
                    <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
                </label>
                <label>
                    Email
                    <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
                </label>
                <label>
                    Phone
                    <input value={phone} onChange={(event) => setPhone(event.target.value)} />
                </label>
                <button type="submit">Register volunteer</button>
                {submitError && <p className="error">{submitError}</p>}
                {success && <p className="success">{success}</p>}
            </form>

            <h2>All volunteers</h2>
            {listError && <p className="error">{listError.message}</p>}
            {skillError && <p className="error">{skillError}</p>}
            {loading && !volunteers && <p>Loading volunteers...</p>}
            {volunteers && (
                <table>
                    <thead>
                        <tr>
                            <th>Name</th>
                            <th>Start Date</th>
                            <th>Email</th>
                            <th>Phone</th>
                            <th>Skills</th>
                            <th>Add Skill</th>
                        </tr>
                    </thead>
                    <tbody>
                        {volunteers.map((v) => (
                            <tr key={v.Volunteer_ID}>
                                <td>{v.Volunteer_Name}</td>
                                <td>{v.Start_Date || '—'}</td>
                                <td>{v.Email || '—'}</td>
                                <td>{v.Phone || '—'}</td>
                                <td>{v.Skills ?? '—'}</td>
                                <td>
                                    <input
                                        value={skillText[v.Volunteer_ID] ?? ''}
                                        onChange={(event) => setSkillText((prev) => ({ ...prev, [v.Volunteer_ID]: event.target.value }))}
                                        aria-label= {'New Skill for ' + v.Volunteer_Name}
                                    />
                                    <button type="button" onClick={() => handleAddSkill(v.Volunteer_ID)}>
                                        Add Skill
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </section>
    );
}
