// Seriell port till hobbymaskinen (GRBL): sidan skickar G-kod rad för rad och läser svaren.
// En tråd läser allt som maskinen skickar till en buffert, som sidan hämtar med serial_read.
use std::io::{Read, Write};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

pub struct Conn {
    port: Box<dyn serialport::SerialPort>,
    buf: Arc<Mutex<String>>,
    stop: Arc<AtomicBool>,
}
pub struct Serial(pub Mutex<Option<Conn>>);

#[tauri::command]
pub fn serial_ports() -> Result<Vec<String>, String> {
    serialport::available_ports()
        .map(|v| v.into_iter().map(|p| p.port_name).collect())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn serial_open(state: tauri::State<Serial>, port: String, baud: u32) -> Result<(), String> {
    let mut g = state.0.lock().map_err(|e| e.to_string())?;
    if let Some(c) = g.take() {
        c.stop.store(true, Ordering::SeqCst);
    }
    let p = serialport::new(&port, baud)
        .timeout(Duration::from_millis(50))
        .open()
        .map_err(|e| e.to_string())?;
    let mut r = p.try_clone().map_err(|e| e.to_string())?;
    let buf = Arc::new(Mutex::new(String::new()));
    let stop = Arc::new(AtomicBool::new(false));
    let (b2, s2) = (buf.clone(), stop.clone());
    std::thread::spawn(move || {
        let mut tmp = [0u8; 1024];
        while !s2.load(Ordering::SeqCst) {
            match r.read(&mut tmp) {
                Ok(n) if n > 0 => {
                    if let Ok(mut b) = b2.lock() {
                        b.push_str(&String::from_utf8_lossy(&tmp[..n]));
                    }
                }
                Ok(_) => {}
                Err(ref e) if e.kind() == std::io::ErrorKind::TimedOut => {}
                Err(_) => {
                    s2.store(true, Ordering::SeqCst);
                    break;
                }
            }
        }
    });
    *g = Some(Conn { port: p, buf, stop });
    Ok(())
}

#[tauri::command]
pub fn serial_write(state: tauri::State<Serial>, data: String) -> Result<(), String> {
    let mut g = state.0.lock().map_err(|e| e.to_string())?;
    let c = g.as_mut().ok_or("Inte ansluten")?;
    c.port.write_all(data.as_bytes()).map_err(|e| e.to_string())?;
    c.port.flush().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn serial_read(state: tauri::State<Serial>) -> Result<String, String> {
    let g = state.0.lock().map_err(|e| e.to_string())?;
    let c = g.as_ref().ok_or("Inte ansluten")?;
    let text = std::mem::take(&mut *c.buf.lock().map_err(|e| e.to_string())?);
    if text.is_empty() && c.stop.load(Ordering::SeqCst) {
        return Err("Anslutningen bröts".into());
    }
    Ok(text)
}

#[tauri::command]
pub fn serial_close(state: tauri::State<Serial>) -> Result<(), String> {
    if let Some(c) = state.0.lock().map_err(|e| e.to_string())?.take() {
        c.stop.store(true, Ordering::SeqCst);
    }
    Ok(())
}
