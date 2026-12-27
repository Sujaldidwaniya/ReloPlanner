import json
import sqlite3

def connect():
    con=sqlite3.connect("renovation.db")
    con.execute("""
                CREATE TABLE if not exists projects(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                created TEXT DEFAULT CURRENT_TIMESTAMP,
                data TEXT NOT NULL)
    """)
    return con



def save_project(name,data):
    con=connect()
    cursor=con.execute("INSERT INTO projects (name,data) VALUES (?,?)",(name,json.dumps(data)))
                
    con.commit()
    con.close()
    
    return cursor.lastrowid



def list_project():
    con=connect()
    rows=con.execute("SELECT id,name,created FROM projects").fetchall()

    con.close()
    return [{"id":r[0],"name":r[1],"created":r[2]} for r in rows]




def get_project(project_id):
    con=connect()
    row=con.execute("SELECT name,data from projects WHERE id=?",(project_id,)).fetchone()
    con.close()

    if row is None:
        return None
    else:
        return {"id":project_id,"name":row[0],**json.loads(row[1])}
    

def delete_project(project_id):     
    con = connect()                  
    cursor = con.execute("DELETE FROM projects WHERE id = ?", (project_id,))   
    con.commit()                    
    con.close()                      
    return cursor.rowcount           