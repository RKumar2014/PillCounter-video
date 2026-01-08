"""
Test script for Pill Counter Backend
Verifies server is running and model is working correctly
"""

import requests
import base64
import json
import sys
from PIL import Image
import io

# Server URL
BASE_URL = "http://localhost:8000"

def test_health_check():
    """Test 1: Health check endpoint"""
    print("\n🧪 Test 1: Health Check")
    print("=" * 50)
    
    try:
        response = requests.get(f"{BASE_URL}/health")
        if response.status_code == 200:
            data = response.json()
            print("✅ Server is healthy")
            print(f"   Model: {data.get('model')}")
            print(f"   Device: {data.get('device')}")
            print(f"   Confidence: {data.get('confidence_threshold')}")
            return True
        else:
            print(f"❌ Health check failed: {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ Cannot connect to server: {e}")
        print(f"   Make sure server is running at {BASE_URL}")
        return False


def test_single_detection(image_path=None):
    """Test 2: Single image detection"""
    print("\n🧪 Test 2: Single Image Detection")
    print("=" * 50)
    
    # Create a test image if no path provided
    if image_path is None:
        print("📸 Creating test image...")
        img = Image.new('RGB', (640, 640), color='white')
        buffer = io.BytesIO()
        img.save(buffer, format='JPEG')
        image_bytes = buffer.getvalue()
    else:
        print(f"📸 Loading image: {image_path}")
        with open(image_path, 'rb') as f:
            image_bytes = f.read()
    
    # Encode to base64
    image_base64 = base64.b64encode(image_bytes).decode('utf-8')
    
    try:
        response = requests.post(
            f"{BASE_URL}/detect",
            json={"image": image_base64},
            timeout=30
        )
        
        if response.status_code == 200:
            data = response.json()
            print(f"✅ Detection successful")
            print(f"   Pills detected: {data.get('count', 0)}")
            print(f"   Inference time: {data.get('inference_time_ms', 0):.2f}ms")
            print(f"   Image size: {data.get('image_size', {})}")
            
            if data.get('detections'):
                print(f"   First detection details:")
                det = data['detections'][0]
                print(f"      Position: ({det['x']:.1f}, {det['y']:.1f})")
                print(f"      Size: {det['width']:.1f} x {det['height']:.1f}")
                print(f"      Confidence: {det['confidence']:.2f}")
            
            return True
        else:
            print(f"❌ Detection failed: {response.status_code}")
            print(f"   Response: {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ Detection error: {e}")
        return False


def test_config():
    """Test 3: Configuration endpoints"""
    print("\n🧪 Test 3: Configuration")
    print("=" * 50)
    
    try:
        # Get current config
        response = requests.get(f"{BASE_URL}/config")
        if response.status_code == 200:
            config = response.json()
            print("✅ Current configuration:")
            for key, value in config.items():
                print(f"   {key}: {value}")
            
            # Try updating config
            print("\n📝 Testing config update...")
            new_config = {"confidence_threshold": 0.25}
            response = requests.post(f"{BASE_URL}/config", json=new_config)
            
            if response.status_code == 200:
                print("✅ Config update successful")
                
                # Restore original config
                requests.post(f"{BASE_URL}/config", json=config)
                print("✅ Config restored")
                return True
            else:
                print(f"❌ Config update failed: {response.status_code}")
                return False
        else:
            print(f"❌ Cannot get config: {response.status_code}")
            return False
            
    except Exception as e:
        print(f"❌ Config test error: {e}")
        return False


def test_websocket():
    """Test 4: WebSocket connection (basic check)"""
    print("\n🧪 Test 4: WebSocket Endpoint")
    print("=" * 50)
    print("ℹ️  WebSocket test requires websocket-client library")
    
    try:
        import websocket
        
        ws_url = BASE_URL.replace("http://", "ws://") + "/ws/live"
        print(f"🔌 Connecting to: {ws_url}")
        
        ws = websocket.create_connection(ws_url, timeout=5)
        print("✅ WebSocket connection successful")
        
        # Send a test frame
        img = Image.new('RGB', (640, 640), color='white')
        buffer = io.BytesIO()
        img.save(buffer, format='JPEG')
        image_bytes = buffer.getvalue()
        image_base64 = base64.b64encode(image_bytes).decode('utf-8')
        
        ws.send(json.dumps({"image": image_base64}))
        print("📤 Sent test frame")
        
        result = ws.recv()
        data = json.loads(result)
        print(f"📥 Received response: {data.get('count', 0)} pills detected")
        
        ws.close()
        print("✅ WebSocket test passed")
        return True
        
    except ImportError:
        print("⚠️  Skipping WebSocket test (install: pip install websocket-client)")
        return None
    except Exception as e:
        print(f"❌ WebSocket test failed: {e}")
        return False


def main():
    """Run all tests"""
    print("\n" + "=" * 50)
    print("🚀 PILL COUNTER BACKEND TEST SUITE")
    print("=" * 50)
    
    results = []
    
    # Test 1: Health Check
    results.append(("Health Check", test_health_check()))
    
    if results[0][1]:  # Only continue if server is healthy
        # Test 2: Single Detection
        results.append(("Single Detection", test_single_detection()))
        
        # Test 3: Configuration
        results.append(("Configuration", test_config()))
        
        # Test 4: WebSocket
        ws_result = test_websocket()
        if ws_result is not None:
            results.append(("WebSocket", ws_result))
    
    # Summary
    print("\n" + "=" * 50)
    print("📊 TEST SUMMARY")
    print("=" * 50)
    
    passed = sum(1 for _, result in results if result is True)
    failed = sum(1 for _, result in results if result is False)
    total = len(results)
    
    for test_name, result in results:
        status = "✅ PASS" if result else "❌ FAIL"
        print(f"{status:10} {test_name}")
    
    print("=" * 50)
    print(f"Results: {passed}/{total} passed, {failed}/{total} failed")
    print("=" * 50)
    
    return failed == 0


if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)
