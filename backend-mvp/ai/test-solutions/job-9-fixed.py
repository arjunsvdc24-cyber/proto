# Fixed solution for Job 9: clean_users
def clean_users(users):
    result = []
    for user in users:
        name = (user.get('name') or '').strip()
        email = (user.get('email') or '').strip().lower()
        if name and email:
            result.append({'name': name, 'email': email})
    return result
