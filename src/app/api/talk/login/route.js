export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import bcrypt from 'bcryptjs';
import dbConnect from '@/lib/mongoose';
import User from '@/models/User';
import { setSessionCookie } from '@/lib/session';

function serverErrorMessage(error) {
    const message = error?.message || '';
    if (message.includes('SESSION_SECRET')) return 'The server is missing SESSION_SECRET. Add it to the hosting settings and redeploy.';
    if (message.includes('MONGODB_URI')) return 'The server is missing MONGODB_URI. Add it to the hosting settings and redeploy.';
    return 'The server could not complete sign in. Check its database connection and try again.';
}

// Always answer with JSON: an uncaught error would send an empty response the login page can't read.
export async function POST(request) {
    try {
        return await login(request);
    } catch (error) {
        console.error('Login failed:', error);
        return Response.json({ error: serverErrorMessage(error) }, { status: 500 });
    }
}

async function login(request) {
    const { username, password } = await request.json().catch(() => ({}));

    const name = String(username || '').trim().toLowerCase();
    const pass = String(password || '');

    if (!name) {
        return Response.json(
            { errors: { username: 'Username is required.' } },
            { status: 422 },
        );
    }
    if (!pass) {
        return Response.json(
            { errors: { password: 'Password is required.' } },
            { status: 422 },
        );
    }

    await dbConnect();
    const user = await User.findOne({ username: name }).select('+password username role');

    // No such user -> tell the client to offer registration.
    if (!user) {
        return Response.json(
            { code: 'no-account', message: 'No account for that username.' },
            { status: 404 },
        );
    }

    if (!pass) {
        return Response.json(
            { errors: { password: 'Password is required.' } },
            { status: 422 },
        );
    }

    const ok = await bcrypt.compare(pass, user.password);
    if (!ok) {
        return Response.json(
            { errors: { password: 'Incorrect password.' } },
            { status: 422 },
        );
    }

    const role = user.role === 'superadmin' ? 'superadmin' : 'user';
    await setSessionCookie({
        uid: user._id.toString(),
        username: user.username,
        role,
    });
    return Response.json({ ok: true, username: user.username, role });
}
